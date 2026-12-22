import json
from pathlib import Path

import pytest
from fastapi import HTTPException
from starlette.requests import Request

from partygame.api.api_v1.endpoints import media as media_endpoints
from partygame.core.config import settings
from partygame.schemas import JoinRequest, Lobby, MediaKind
from partygame.service import player as player_service
from partygame.service.media import LocalFilesystemMediaStorage
from partygame.state import GameStateRepository
from tests.test_state_repo_cleanup import FakeRedis


def _request_with_body(body: bytes) -> Request:
    async def receive():
        return {"type": "http.request", "body": body, "more_body": False}

    scope = {
        "type": "http",
        "method": "POST",
        "path": "/api/v1/media",
        "headers": [],
    }
    return Request(scope, receive)


@pytest.mark.asyncio
async def test_media_upload_and_fetch(tmp_path):
    storage = LocalFilesystemMediaStorage(root=tmp_path / "media", public_base="/api/v1/media")

    upload_response = await media_endpoints.upload_media(
        request=_request_with_body(b"<svg>hello</svg>"),
        kind=MediaKind.IMAGE,
        filename="Tallinn skyline.svg",
        content_type="image/svg+xml",
        storage=storage,
    )
    assert upload_response.kind == "image"
    assert upload_response.original_filename == "Tallinn skyline.svg"
    assert upload_response.public_url.startswith("/api/v1/media/")

    asset_id = upload_response.id
    meta_response = await media_endpoints.get_media_meta(asset_id=asset_id, storage=storage)
    assert meta_response.id == asset_id

    file_response = await media_endpoints.get_media_file(asset_id=asset_id, storage=storage)
    assert file_response.media_type == "image/svg+xml"
    assert Path(file_response.path).read_bytes() == b"<svg>hello</svg>"


@pytest.mark.asyncio
async def test_media_upload_limit_comes_from_settings(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "MEDIA_MAX_UPLOAD_MB", 1)
    storage = LocalFilesystemMediaStorage(root=tmp_path / "media", public_base="/api/v1/media")

    upload_response = await media_endpoints.upload_media(
        request=_request_with_body(b"x" * (1024 * 1024)),
        kind=MediaKind.VIDEO,
        filename="clip.mp4",
        content_type="video/mp4",
        storage=storage,
    )
    assert upload_response.size_bytes == 1024 * 1024

    with pytest.raises(HTTPException) as error:
        await media_endpoints.upload_media(
            request=_request_with_body(b"x" * (1024 * 1024 + 1)),
            kind=MediaKind.VIDEO,
            filename="clip-too-large.mp4",
            content_type="video/mp4",
            storage=storage,
        )

    assert error.value.status_code == 413


@pytest.mark.asyncio
async def test_seed_media_fetch(tmp_path):
    storage = LocalFilesystemMediaStorage(root=tmp_path / "media", public_base="/api/v1/media")

    source = Path(__file__).resolve().parents[1] / "media_seed" / "city-skyline.svg"
    target = storage.seed_dir / "city-skyline.svg"
    target.write_bytes(source.read_bytes())
    storage.ensure_seed_asset(
        asset_id="demo-city-skyline",
        kind=MediaKind.IMAGE,
        filename="city-skyline.svg",
        content_type="image/svg+xml",
        seed_relative_path="city-skyline.svg",
    )

    asset = await media_endpoints.get_media_meta(asset_id="demo-city-skyline", storage=storage)
    response = await media_endpoints.get_media_file(asset_id="demo-city-skyline", storage=storage)

    assert asset.public_url == "/api/v1/media/demo-city-skyline"
    assert response.media_type == "image/svg+xml"


def _forged_metadata(storage_path: Path | str) -> bytes:
    return json.dumps(
        {
            "id": "x",
            "kind": "image",
            "storage_path": str(storage_path),
            "original_filename": "x",
            "content_type": "x",
            "size_bytes": 1,
            "public_url": "x",
        }
    ).encode()


@pytest.mark.asyncio
async def test_asset_id_cannot_reach_uploaded_metadata(tmp_path):
    storage = LocalFilesystemMediaStorage(root=tmp_path / "media")
    victim = tmp_path / "victim.txt"
    victim.write_text("keep")
    forged = await storage.save(
        content=_forged_metadata(victim),
        kind=MediaKind.IMAGE,
        filename="x.json",
        content_type="",
    )
    asset_id = f"../assets/{forged.id}"
    assert (storage.metadata_dir / f"{asset_id}.json").exists()

    for action in (storage.get, storage.delete):
        with pytest.raises(HTTPException) as error:
            await action(asset_id)
        assert error.value.status_code == 404

    assert victim.read_text() == "keep"


@pytest.mark.asyncio
@pytest.mark.parametrize("relative", [True, False])
async def test_storage_path_cannot_leave_media_root(tmp_path, relative):
    storage = LocalFilesystemMediaStorage(root=tmp_path / "media")
    victim = tmp_path / "victim.txt"
    victim.write_text("keep")
    (storage.metadata_dir / "forged.json").write_bytes(
        _forged_metadata("../victim.txt" if relative else victim)
    )
    asset = await storage.get("forged")

    with pytest.raises(HTTPException):
        await storage.open(asset)
    with pytest.raises(HTTPException):
        await storage.delete("forged")

    assert victim.read_text() == "keep"


@pytest.mark.asyncio
async def test_removing_player_keeps_media_named_as_avatar(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "MEDIA_ROOT", str(tmp_path / "media"))
    monkeypatch.setattr(player_service, "publish", _ignore_publish)
    storage = LocalFilesystemMediaStorage()
    asset = await storage.save(
        content=b"someone else's picture",
        kind=MediaKind.IMAGE,
        filename="picture.png",
        content_type="image/png",
    )
    redis = FakeRedis()
    repo = GameStateRepository(redis)
    await repo.create_lobby(Lobby(id="g1", join_code="ABCDE", host_enabled=False))
    player = await player_service.create(
        redis,
        join_request=JoinRequest(
            join_code="ABCDE",
            player_name="Mallory",
            avatar_kind="custom",
            avatar_asset_id=asset.id,
        ),
        game_id="g1",
    )

    await player_service.remove(redis, lobby_id="g1", player_id=player.id)

    assert await repo.get_player("g1", player.id) is None
    path = await storage.open(await storage.get(asset.id))
    assert path.read_bytes() == b"someone else's picture"


async def _ignore_publish(*_args):
    pass
