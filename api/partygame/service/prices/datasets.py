import asyncio
from datetime import UTC, datetime, timedelta
from itertools import combinations
from uuid import uuid4

from sqlalchemy import delete, select, text

from partygame.db.postgres import AsyncSessionLocal
from partygame.schemas.game_session import DatasetSnapshot
from partygame.schemas.price_catalog import PRODUCT_RANGES, SOURCE_RANGES, sources_for
from partygame.schemas.price_game import PriceGameSettings, PriceProduct
from partygame.service.prices.generator import (
    InsufficientPriceData,
    PriceGenerator,
    comparison_graph,
    has_capacity,
    unique_products,
)
from partygame.service.prices.matching import maximum_pairs
from partygame.service.prices.quality import validate_dataset
from partygame.service.prices.selection import GENERATOR_VERSION
from partygame.state.price_models import PriceDatasetLease, PriceDatasetRecord

DATASET_LOCK = 49192731
QUESTION_COUNTS = (5, 10, 15, 20)


def playable_combinations(records: list[tuple[str, list[dict]]]) -> list[dict]:
    """Every mode, category choice and length that the latest ``(source, products)`` can fill."""
    sources = {source for source, _ in records}
    products = unique_products(product for _, items in records for product in items)
    graph = comparison_graph(products)
    feasible = []
    for size in range(1, len(PRODUCT_RANGES) + 1):
        for ranges in combinations(PRODUCT_RANGES, size):
            if {SOURCE_RANGES[s] for s in sources_for(ranges) if s in sources} != set(ranges):
                continue
            positions = {}
            for index, product in enumerate(products):
                if product.product_range in ranges:
                    positions[index] = len(positions)
            reduced = [[positions[j] for j in graph[i] if j in positions] for i in positions]
            pairs_count = len(maximum_pairs(reduced, max(QUESTION_COUNTS)))
            for mode in ["guess", "compare", "mixed"]:
                for count in QUESTION_COUNTS:
                    config = PriceGameSettings(
                        mode=mode, product_ranges=list(ranges), questions=count
                    )
                    if has_capacity(config, len(positions), pairs_count):
                        feasible.append(
                            {"mode": mode, "product_ranges": list(ranges), "questions": count}
                        )
    return feasible


class PriceDatasets:
    def __init__(self, sessionmaker=AsyncSessionLocal):
        self.sessionmaker = sessionmaker

    async def latest(self, session):
        records = (
            await session.scalars(
                select(PriceDatasetRecord).order_by(PriceDatasetRecord.captured_at.desc())
            )
        ).all()
        latest = {}
        for record in records:
            latest.setdefault(record.source, record)
        return latest

    def snapshot(self, records):
        if not records:
            raise InsufficientPriceData("No product dataset")
        return DatasetSnapshot(
            source_id="estonian-prices",
            dataset_id="price_guessing",
            version="+".join(sorted(r.id for r in records)),
            captured_at=min(r.captured_at for r in records),
            records=[p for r in records for p in r.products],
        )

    async def prepare(self, settings: PriceGameSettings, seed: int, session_id: str):
        async with self.sessionmaker() as session, session.begin():
            await session.execute(text("SELECT pg_advisory_xact_lock(:key)"), {"key": DATASET_LOCK})
            latest = await self.latest(session)
            sources = [s for s in sources_for(settings.product_ranges) if s in latest]
            if {SOURCE_RANGES[s] for s in sources} != set(settings.product_ranges):
                raise InsufficientPriceData("Missing product range")
            records = [latest[source] for source in sources]
            snapshot = self.snapshot(records)
            # Off the event loop, so running games never wait for a new one.
            bundles = await asyncio.to_thread(
                PriceGenerator().generate, settings, seed=seed, dataset=snapshot
            )
            for record in records:
                session.add(PriceDatasetLease(session_id=session_id, dataset_id=record.id))
            return bundles, [
                {
                    "source_id": r.source,
                    "dataset_id": "price_guessing",
                    "dataset_version": r.id,
                    "captured_at": r.captured_at,
                    "generator_version": GENERATOR_VERSION,
                    "seed": seed,
                }
                for r in records
            ]

    async def availability(self):
        async with self.sessionmaker() as session:
            latest = await self.latest(session)
            result = []
            for product_range in PRODUCT_RANGES:
                records = [latest[s] for s in sources_for([product_range]) if s in latest]
                result.append(
                    {
                        "product_range": product_range,
                        "available": bool(records),
                        "captured_at": min(r.captured_at for r in records) if records else None,
                    }
                )
            records = [(record.source, record.products) for record in latest.values()]
        # Off the event loop, so running games never wait.
        feasible = await asyncio.to_thread(playable_combinations, records)
        return {
            "ranges": result,
            "combinations": feasible,
            "modes": ["guess", "compare", "mixed"],
            "questions": list(QUESTION_COUNTS),
            "answer_seconds": [15, 30, 45, 60],
            "reveal_seconds": [4, 6, 8, 10, 15],
        }

    async def publish(
        self, source: str, products: list[PriceProduct], *, accept_price_changes=False
    ):
        record = PriceDatasetRecord(
            id=uuid4().hex,
            source=source,
            captured_at=datetime.now(UTC),
            products=[p.model_dump(mode="json") for p in products],
        )
        async with self.sessionmaker() as session, session.begin():
            await session.execute(text("SELECT pg_advisory_xact_lock(:key)"), {"key": DATASET_LOCK})
            latest = (await self.latest(session)).get(source)
            previous = [PriceProduct.model_validate(p) for p in latest.products] if latest else []
            validate_dataset(source, products, previous, accept_price_changes=accept_price_changes)
            session.add(record)
        return record.id

    async def cleanup(self, repo, storage):
        async with self.sessionmaker() as session, session.begin():
            await session.execute(text("SELECT pg_advisory_xact_lock(:key)"), {"key": DATASET_LOCK})
            grace = datetime.now(UTC) - timedelta(hours=2)
            leases = (await session.scalars(select(PriceDatasetLease))).all()
            for lease in leases:
                if lease.created_at < grace and not await repo.lobby_exists(lease.session_id):
                    await session.delete(lease)
            await session.flush()
            latest_ids = {r.id for r in (await self.latest(session)).values()}
            retained = set(await session.scalars(select(PriceDatasetLease.dataset_id))) | latest_ids
            records = (await session.scalars(select(PriceDatasetRecord))).all()
            for record in records:
                if record.id in retained or record.captured_at >= grace:
                    continue
                for product in record.products:
                    # Each version owns its images. Failed deletes leave the record retryable.
                    try:
                        await storage.delete(product["image_asset_id"])
                    except Exception as error:
                        if getattr(error, "status_code", None) != 404:
                            raise
                await session.execute(
                    delete(PriceDatasetRecord).where(PriceDatasetRecord.id == record.id)
                )
