import pytest
from pydantic import ValidationError

from partygame.schemas import Lobby
from partygame.schemas.game_definition import (
    EvaluationRule,
    EvaluationType,
    GameDefinition,
    PlayerInputDefinition,
    PlayerInputKind,
    RoundDefinition,
    StepDefinition,
)
from partygame.service.game import GameRuntimeService
from partygame.service.player import public_runtime_snapshot
from partygame.service.runtime.scheduler import RuntimeTransitionScheduler
from tests.test_game_runtime import FakeRepo

NOTE = "The Night Watch, Rembrandt, 1642"
NEXT_NOTE = "The Kiss, Gustav Klimt, 1908"


def museum_step(step_id: str, note: str | None, evaluation=EvaluationType.EXACT_TEXT):
    return StepDefinition(
        id=step_id,
        title="Where is this painting?",
        reveal_note=note,
        player_input=PlayerInputDefinition(
            kind=PlayerInputKind.RADIO, options=["Rijksmuseum", "Louvre"]
        ),
        evaluation=EvaluationRule(type_=evaluation, answer="Rijksmuseum"),
    )


class MuseumProvider:
    def __init__(self, *steps: StepDefinition):
        self.steps = list(steps)

    async def load(self, definition_id: str) -> GameDefinition:
        return GameDefinition(
            id=definition_id,
            title="Museums",
            rounds=[RoundDefinition(id="round1", steps=self.steps)],
        )

    async def list_definitions(self):
        return []


def museum_game(*steps: StepDefinition, host: bool = True):
    service = GameRuntimeService(repo=FakeRepo(), definition_provider=MuseumProvider(*steps))
    return service, Lobby(id="g1", join_code="ABCDE", definition_id="museums", host_enabled=host)


@pytest.mark.asyncio
async def test_note_is_only_for_the_host_until_the_reveal():
    service, lobby = museum_game(museum_step("first", NOTE), museum_step("second", NEXT_NOTE))
    await service.start_game(lobby)

    snapshot = await service.build_snapshot(lobby)
    public = public_runtime_snapshot(snapshot, viewer_player_id="p1")

    assert snapshot.host_note == NOTE
    assert public.active_step.has_reveal_note is True
    # The next question travels along too, and must not carry its note either.
    assert public.next_item.step.id == "second"
    assert NOTE not in public.model_dump_json()
    assert NEXT_NOTE not in snapshot.model_dump_json()

    await service.show_answer_reveal(lobby)
    public = public_runtime_snapshot(await service.build_snapshot(lobby))

    assert public.revealed_note == NOTE
    assert public.host_note is None
    assert NEXT_NOTE not in public.model_dump_json()

    await service.advance_step(lobby)
    public = public_runtime_snapshot(await service.build_snapshot(lobby))

    assert public.active_step.id == "second"
    assert public.revealed_note is None

    await service.show_answer_reveal(lobby)
    looked_back = (await service.show_previous_reveal(lobby))[-1]
    assert looked_back.revealed_note == NOTE


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "step",
    [
        museum_step("plain", None),
        museum_step("blank", "  "),
        museum_step("no_reveal", NOTE, EvaluationType.NONE),
    ],
)
async def test_questions_without_a_note_or_a_reveal_promise_none(step):
    service, lobby = museum_game(step)
    await service.start_game(lobby)

    snapshot = await service.build_snapshot(lobby)

    assert snapshot.active_step.has_reveal_note is False
    assert snapshot.host_note is None


@pytest.mark.asyncio
@pytest.mark.parametrize(("note", "seconds"), [(None, 4.0), (NOTE, 8.0)])
async def test_hostless_reveal_stays_longer_with_a_note(note, seconds):
    service, lobby = museum_game(museum_step("first", note), host=False)
    await service.start_game(lobby)
    await service.submit_player_input(lobby, "p1", "Louvre")
    await service.submit_player_input(lobby, "p2", "Rijksmuseum")

    transition = await RuntimeTransitionScheduler().next_transition(
        lobby=lobby, snapshot=await service.build_snapshot(lobby), runtime=service
    )

    assert transition.kind == "hostless_answer_reveal"
    assert transition.delay_seconds == seconds


def test_note_length_is_limited():
    assert museum_step("first", "x" * 200).reveal_note == "x" * 200
    with pytest.raises(ValidationError):
        museum_step("first", "x" * 201)
