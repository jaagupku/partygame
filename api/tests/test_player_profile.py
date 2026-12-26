import json

import pytest
import pytest_asyncio
from fastapi import HTTPException
from pydantic import ValidationError

from partygame import schemas
from partygame.api.api_v1.endpoints.lobby import update_player_profile
from partygame.service.game_sessions import compose_rounds
from partygame.state import GameKeyFactory, GameStateRepository
from tests.test_game_sessions import bundle
from tests.test_lobby_continuation import ReplayRedis, request

FOX = schemas.UpdatePlayerProfile(name="  Alicia ", avatar_kind="preset", avatar_preset_key="fox")


@pytest_asyncio.fixture(params=["trivia", "drawing_mashup"])
async def lobby(request):
    repo = GameStateRepository(ReplayRedis())
    await repo.create_lobby(
        schemas.Lobby(
            id="g1",
            join_code="ABCDE",
            starter_id="p1",
            definition_id="test-quiz",
            session_version=1,
            game_type=request.param,
        )
    )
    prepared = compose_rounds([bundle()], definition_id="test-quiz", title="Quiz")
    await repo.set_component_state(
        "g1", "prepared_session", {"snapshot": prepared.model_dump(mode="json")}
    )
    await repo.create_player(
        schemas.Player(
            id="p1",
            game_id="g1",
            name="Alice",
            status=schemas.ConnectionStatus.CONNECTED,
            avatar_kind="custom",
            avatar_url="/api/v1/media/photo",
            avatar_asset_id="photo",
        )
    )
    await repo.create_player(schemas.Player(id="p2", game_id="g1", name="Bob"))
    return repo, await repo.issue_connection_token("g1", "p1")


@pytest.mark.asyncio
async def test_waiting_player_changes_profile_on_every_screen(lobby):
    repo, token = lobby
    result = await update_player_profile("g1", "p1", request(token, player=True), FOX, repo.redis)

    assert result == await repo.get_player("g1", "p1")
    assert result.name == "Alicia"
    assert result.avatar_preset_key == "fox"
    assert result.avatar_url is None and result.avatar_asset_id is None
    assert result.status == schemas.ConnectionStatus.CONNECTED
    assert await repo.verify_connection_token("g1", token, "p1")

    published = {channel: json.loads(message) for channel, message in repo.redis.published}
    assert set(published) == {
        GameKeyFactory.display_channel("g1"),
        GameKeyFactory.player_channel("g1", "p1"),
        GameKeyFactory.player_channel("g1", "p2"),
    }
    for message in published.values():
        assert message["type_"] == "runtime_snapshot"
        assert message["revision"] == 1
        assert [player["name"] for player in message["players"]] == ["Alicia", "Bob"]


@pytest.mark.asyncio
async def test_profile_is_fixed_once_the_game_starts(lobby):
    repo, token = lobby
    await repo.set_lobby_fields("g1", state=schemas.GameState.RUNNING)
    with pytest.raises(HTTPException) as error:
        await update_player_profile("g1", "p1", request(token, player=True), FOX, repo.redis)
    assert error.value.status_code == 409
    assert (await repo.get_player("g1", "p1")).name == "Alice"
    assert repo.redis.published == []


@pytest.mark.asyncio
async def test_player_cannot_change_someone_else(lobby):
    repo, token = lobby
    with pytest.raises(HTTPException) as error:
        await update_player_profile("g1", "p2", request(token, player=True), FOX, repo.redis)
    assert error.value.status_code == 403
    assert (await repo.get_player("g1", "p2")).name == "Bob"


@pytest.mark.parametrize("name", ["", "   ", "x" * 33])
def test_profile_name_has_the_same_limits_as_joining(name):
    with pytest.raises(ValidationError):
        schemas.UpdatePlayerProfile(name=name)
