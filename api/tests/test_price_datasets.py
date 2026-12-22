import os
import sys
import threading
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest
import pytest_asyncio
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from partygame.db.postgres import Base
from partygame.schemas.calorie_game import CalorieGameSettings
from partygame.schemas.price_game import PriceGameSettings, PriceProduct
from partygame.service.calories.datasets import CalorieDatasets
from partygame.service.prices import refresh as refresh_module
from partygame.service.prices.datasets import PriceDatasets, playable_combinations
from partygame.service.prices.generator import InsufficientPriceData, PriceGenerator
from partygame.state.price_models import PriceDatasetLease, PriceDatasetRecord
from tests.test_price_game import dataset


@pytest_asyncio.fixture()
async def store():
    url = os.environ.get("POSTGRES_TEST_DATABASE_URL")
    if not url:
        pytest.skip("POSTGRES_TEST_DATABASE_URL is not configured")
    engine = create_async_engine(url)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    yield PriceDatasets(async_sessionmaker(engine, expire_on_commit=False))
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await engine.dispose()


def products():
    return [
        PriceProduct.model_validate(p).model_copy(
            update={
                "category": f"category-{i % 3}",
                "image_width": 600,
                "image_height": 600,
                "image_sha256": f"{i:064x}",
            }
        )
        for i, p in enumerate(dataset().records)
        if p["retailer"] == "rimi"
    ]


@pytest.mark.asyncio
async def test_empty_availability_and_prepared_versions_survive_refresh(store):
    assert (await store.availability())["combinations"] == []
    original = await store.publish("rimi", products())
    bundles, provenance = await store.prepare(
        PriceGameSettings(product_range="groceries"), 123, "session"
    )
    frozen = bundles[0].model_dump(mode="json")
    changed = [p.model_copy(update={"price_minor": p.price_minor + 1}) for p in products()]
    new = await store.publish("rimi", changed)
    assert original != new
    assert bundles[0].model_dump(mode="json") == frozen
    assert provenance[0]["dataset_version"] == original
    availability = await store.availability()
    assert len(availability["combinations"]) == 12
    assert availability["ranges"][0]["available"] is True
    assert availability["ranges"][1]["available"] is False


@pytest.mark.asyncio
async def test_cleanup_retains_active_session_images_then_releases_them(store):
    old = await store.publish("rimi", products())
    await store.prepare(PriceGameSettings(product_range="groceries"), 1, "session")
    await store.publish(
        "rimi", [p.model_copy(update={"image_asset_id": "new-" + p.id}) for p in products()]
    )
    async with store.sessionmaker() as session, session.begin():
        record = await session.get(PriceDatasetRecord, old)
        record.captured_at = datetime.now(UTC) - timedelta(days=8)
        lease = await session.get(PriceDatasetLease, ("session", old))
        lease.created_at = datetime.now(UTC) - timedelta(days=1)
    repo, storage = AsyncMock(), AsyncMock()
    repo.lobby_exists.return_value = True
    await store.cleanup(repo, storage)
    storage.delete.assert_not_called()
    repo.lobby_exists.return_value = False
    await store.cleanup(repo, storage)
    assert storage.delete.await_count == len(products())
    async with store.sessionmaker() as session:
        assert await session.get(PriceDatasetRecord, old) is None


@pytest.mark.asyncio
async def test_refresh_failure_retains_previous_dataset_and_cleans_staged_images(
    store, monkeypatch
):
    old = await store.publish("rimi", products())
    monkeypatch.setattr(refresh_module, "collect", AsyncMock(return_value=products()[:2]))
    monkeypatch.setattr(refresh_module, "fetch", lambda *args: b"fixture-image")
    monkeypatch.setattr(
        refresh_module,
        "inspect_image",
        lambda _: (
            "png",
            "image/png",
            {"image_width": 600, "image_height": 600, "image_sha256": "a" * 64},
        ),
    )
    monkeypatch.setattr(refresh_module, "get_connection", lambda: AsyncMock())
    storage = AsyncMock()
    storage.save.return_value = SimpleNamespace(id="temporary")
    storage.build_public_url = lambda _: "/api/v1/media/temporary"
    assert await refresh_module.refresh(sources=("rimi",), datasets=store, storage=storage) is False
    assert storage.delete.await_count == 2
    async with store.sessionmaker() as session:
        assert [r.id for r in await session.scalars(select(PriceDatasetRecord))] == [old]


@pytest.mark.asyncio
async def test_refresh_excludes_concurrent_workers_and_startup_skips_existing(store, monkeypatch):
    collect = AsyncMock()
    monkeypatch.setattr(refresh_module, "collect", collect)
    monkeypatch.setattr(refresh_module, "get_connection", lambda: AsyncMock())
    async with store.sessionmaker() as lock:
        await lock.execute(
            text("SELECT pg_advisory_lock(:key)"), {"key": refresh_module.REFRESH_LOCK}
        )
        try:
            assert await refresh_module.refresh(datasets=store, storage=AsyncMock()) is False
        finally:
            await lock.execute(
                text("SELECT pg_advisory_unlock(:key)"), {"key": refresh_module.REFRESH_LOCK}
            )
    collect.assert_not_called()
    await store.publish("rimi", products())
    assert (
        await refresh_module.refresh(
            missing_only=True, sources=("rimi",), datasets=store, storage=AsyncMock()
        )
        is True
    )
    collect.assert_not_called()


@pytest.mark.asyncio
async def test_invalid_candidate_never_replaces_published_version(store):
    old = await store.publish("rimi", products())
    for candidate in [
        products()[:5],
        products() + [products()[0]],
        [p.model_copy(update={"category": "single"}) for p in products()],
        [p.model_copy(update={"price_minor": p.price_minor * 10}) for p in products()],
    ]:
        with pytest.raises(ValueError):
            await store.publish("rimi", candidate)
        async with store.sessionmaker() as session:
            assert (await store.latest(session))["rimi"].id == old


@pytest.mark.asyncio
async def test_refresh_rejects_broken_images_and_retains_last_good(store, monkeypatch):
    old = await store.publish("rimi", products())
    monkeypatch.setattr(refresh_module, "collect", AsyncMock(return_value=products()))
    monkeypatch.setattr(refresh_module, "fetch", lambda *args: b"not an image")
    monkeypatch.setattr(refresh_module, "get_connection", lambda: AsyncMock())
    storage = AsyncMock()
    assert await refresh_module.refresh(sources=("rimi",), datasets=store, storage=storage) is False
    storage.save.assert_not_called()
    async with store.sessionmaker() as session:
        assert (await store.latest(session))["rimi"].id == old


@pytest.mark.asyncio
async def test_category_publication_and_cross_source_leases(store):
    from partygame.schemas.price_catalog import SOURCE_RANGES

    versions = {}
    for source, product_range in SOURCE_RANGES.items():
        candidates = [
            p.model_copy(
                update={
                    "retailer": source,
                    "product_range": product_range,
                    "source_url": f"https://{source}.ee/{p.id}",
                }
            )
            for p in products()
        ]
        versions[source] = await store.publish(source, candidates)
    available = await store.availability()
    assert len(available["combinations"]) == 372
    bundles, provenance = await store.prepare(
        PriceGameSettings(mode="compare", product_ranges=["furniture", "electronics"]),
        123,
        "mixed-sources",
    )
    assert {p["source_id"] for p in provenance} == {"tootemaailm", "klick", "arvutitark"}
    assert all(
        {p.retailer for p in step.price_question.reveal}
        in ({"tootemaailm", "klick"}, {"tootemaailm", "arvutitark"})
        for step in bundles[0].rounds[0].steps
    )
    async with store.sessionmaker() as session:
        leases = (await session.scalars(select(PriceDatasetLease))).all()
        assert {lease.dataset_id for lease in leases} == {
            versions["tootemaailm"],
            versions["klick"],
            versions["arvutitark"],
        }


def test_playable_combinations_match_what_the_generator_can_make():
    records = [
        (source, [p for p in dataset().records if p["retailer"] == source])
        for source in dict.fromkeys(p["retailer"] for p in dataset().records)
    ]
    found = playable_combinations(records)
    assert found
    snapshot = dataset()
    offered = {(c["mode"], tuple(c["product_ranges"]), c["questions"]) for c in found}
    ranges = {tuple(c["product_ranges"]) for c in found}
    for mode in ("guess", "compare", "mixed"):
        for product_ranges in ranges:
            for questions in (5, 10, 15, 20):
                settings = PriceGameSettings(
                    mode=mode, product_ranges=list(product_ranges), questions=questions
                )
                try:
                    PriceGenerator().generate(settings, seed=1, dataset=snapshot)
                    possible = True
                except InsufficientPriceData:
                    possible = False
                assert ((mode, product_ranges, questions) in offered) is possible


@pytest.mark.parametrize("datasets", [PriceDatasets, CalorieDatasets])
@pytest.mark.asyncio
async def test_making_questions_does_not_block_running_games(monkeypatch, datasets):
    """Phones share the event loop, so slow question generation must run elsewhere."""
    module = sys.modules[datasets.__module__]
    loop_thread = threading.get_ident()
    threads = []

    def generate(self, settings, *, seed, dataset):
        threads.append(threading.get_ident())
        return []

    monkeypatch.setattr(getattr(module, datasets.__name__[:-8] + "Generator"), "generate", generate)
    record = SimpleNamespace(
        id="v1", source="rimi", captured_at=datetime.now(UTC), products=dataset().records
    )
    monkeypatch.setattr(datasets, "latest", AsyncMock(return_value={"rimi": record}))
    settings = (
        PriceGameSettings(product_ranges=["groceries"])
        if datasets is PriceDatasets
        else CalorieGameSettings()
    )
    session = MagicMock(execute=AsyncMock())
    session.__aenter__.return_value = session
    session.begin.return_value = AsyncMock()
    await datasets(lambda: session).prepare(settings, 1, "session")
    assert threads and threads[0] != loop_thread
    session.add.assert_called_once()
