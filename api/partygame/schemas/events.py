from enum import StrEnum, auto
from typing import Any, Literal

from pydantic import BaseModel, Field

from .calorie_game import CalorieCard, CalorieResult, CalorieReveal
from .drawing_game import DrawingGameView
from .game_definition import DefinitionTheme, MapInputConfig, PlayerInputKind
from .lobby import GameState, Player
from .price_game import PriceCard, PriceResult, PriceReveal


class Event(StrEnum):
    PLAYER_CONNECTED = auto()
    PLAYER_DISCONNECTED = auto()
    PLAYER_JOINED = auto()
    SET_HOST = auto()
    KICK_PLAYER = auto()
    START_GAME = auto()
    RESET_STEP = auto()
    SHOW_ANSWER_REVEAL = auto()
    SHOW_QUESTION = auto()
    SHOW_PREVIOUS_REVEAL = auto()
    SHOW_NEXT_REVEAL = auto()
    SCOREBOARD_VISIBILITY = auto()
    UPDATE_SCORE = auto()
    STEP_ADVANCED = auto()
    SCORES_UPDATED = auto()
    PLAYER_INPUT_SUBMITTED = auto()
    PRICE_REVEAL_READY = auto()
    BUZZER_STATE = auto()
    BUZZER_CLICKED = auto()
    RUNTIME_SNAPSHOT = auto()
    SUBMISSIONS_UPDATED = auto()
    REVEALED_SUBMISSION = auto()
    BUZZER_REVIEWED = auto()
    CLOSE_STEP = auto()
    REVIEW_SUBMISSION = auto()
    RUNTIME_PATCH = auto()
    RESYNC_REQUEST = auto()
    REVEAL_END_GAME = auto()
    ADVANCE_END_GAME_STAGE = auto()
    TOGGLE_END_GAME_AUTOPLAY = auto()
    PLAYER_REACTION = auto()
    MEDIA_PLAYBACK = auto()
    ANSWER_JUDGED = auto()
    DRAWING_VOTE_SUBMITTED = auto()
    COLLECT_PLAYER_DRAFTS = auto()
    SUBMISSION_REJECTED = auto()


class BaseEvent(BaseModel):
    type_: str


class PlayerJoinedEvent(BaseEvent):
    type_: str = Event.PLAYER_JOINED
    player: Player


class PlayerConnectedEvent(BaseEvent):
    type_: str = Event.PLAYER_CONNECTED
    player_id: str


class PlayerDisconnectedEvent(BaseEvent):
    type_: str = Event.PLAYER_DISCONNECTED
    player_id: str


class SetHostEvent(BaseEvent):
    type_: str = Event.SET_HOST
    player_id: str


class KickPlayerEvent(BaseEvent):
    type_: str = Event.KICK_PLAYER
    player_id: str


class StartGameEvent(BaseEvent):
    type_: str = Event.START_GAME


class ResetStepEvent(BaseEvent):
    type_: str = Event.RESET_STEP


class ShowAnswerRevealEvent(BaseEvent):
    type_: str = Event.SHOW_ANSWER_REVEAL


class ShowQuestionEvent(BaseEvent):
    type_: str = Event.SHOW_QUESTION


class ShowPreviousRevealEvent(BaseEvent):
    type_: str = Event.SHOW_PREVIOUS_REVEAL


class ShowNextRevealEvent(BaseEvent):
    type_: str = Event.SHOW_NEXT_REVEAL


class ScoreboardVisibilityEvent(BaseEvent):
    type_: str = Event.SCOREBOARD_VISIBILITY
    visible: bool


class UpdateScoreEvent(BaseEvent):
    type_: str = Event.UPDATE_SCORE
    player_id: str
    add_score: int = 0
    set_score: int | None = None


class PlayerInputSubmittedEvent(BaseEvent):
    type_: str = Event.PLAYER_INPUT_SUBMITTED
    component_id: str | None = None
    player_id: str = ""
    value: Any


class PriceRevealReadyEvent(BaseEvent):
    type_: str = Event.PRICE_REVEAL_READY
    step_id: str
    ready: bool


class DrawingVoteSubmittedEvent(BaseEvent):
    type_: str = Event.DRAWING_VOTE_SUBMITTED
    player_id: str = ""
    drawing_id: str


class CollectPlayerDraftsEvent(BaseEvent):
    type_: str = Event.COLLECT_PLAYER_DRAFTS
    step_id: str
    reason: Literal["timer_expired", "host_reveal"]


class SubmissionRejectedEvent(BaseEvent):
    type_: str = Event.SUBMISSION_REJECTED
    player_id: str
    reason: Literal[
        "invalid_drawing",
        "invalid_submission",
        "duplicate_submission",
        "step_closed",
    ]
    details: str | None = None


class StepAdvancedEvent(BaseEvent):
    type_: str = Event.STEP_ADVANCED
    step_index: int


class ScoresUpdatedEvent(BaseEvent):
    type_: str = Event.SCORES_UPDATED
    updates: dict[str, int] = Field(default_factory=dict)


class CloseStepEvent(BaseEvent):
    type_: str = Event.CLOSE_STEP


class ReviewSubmissionEvent(BaseEvent):
    type_: str = Event.REVIEW_SUBMISSION
    player_id: str
    accepted: bool
    points_override: int | None = None


class BuzzerStateEvent(BaseEvent):
    type_: str = Event.BUZZER_STATE
    active: bool


class BuzzerClickedEvent(BaseEvent):
    type_: str = Event.BUZZER_CLICKED
    player_id: str


class BuzzerReviewedEvent(BaseEvent):
    type_: str = Event.BUZZER_REVIEWED
    player_id: str
    accepted: bool
    disabled_buzzer_player_ids: list[str] = Field(default_factory=list)


class AnswerJudgedEvent(BaseEvent):
    type_: str = Event.ANSWER_JUDGED
    player_id: str
    accepted: bool
    source: Literal["host_review", "auto_evaluation"]
    input_kind: PlayerInputKind = PlayerInputKind.NONE
    batch_id: str
    batch_index: int = 0
    batch_size: int = 1


class RuntimeTimerState(BaseModel):
    seconds: int | None = None
    enforced: bool = False
    started_at: float | None = None
    ends_at: float | None = None
    remaining_seconds: float | None = None


class RuntimeMediaState(BaseModel):
    type_: str
    src: str
    paused: bool = False
    volume: float = 1
    reveal: str | None = None
    loop: bool = False
    autoplay: bool = True
    hide_youtube_title: bool = False
    playback_revision: int = 0
    blur_amount: float = 18.0
    blur_circle_start_size: float = 0.07
    blur_circle_background: str = "blur"
    blur_circle_background_color: str = "#0f172a"
    blur_reveal_curve: tuple[float, float, float, float] | None = None
    blur_circle_reveal_curve: tuple[float, float, float, float] | None = None
    zoom_reveal_curve: tuple[float, float, float, float] | None = None
    zoom_start: float | None = None
    zoom_origin_x: float | None = None
    zoom_origin_y: float | None = None
    reveal_state: str = "idle"
    reveal_started_at: float | None = None
    reveal_elapsed_seconds: float = 0.0
    reveal_duration_seconds: float | None = None


# Server-timed aisle sweep before each later Price Guessing question opens.
PRICE_TRANSITION_MS = 600


class PriceTransitionState(BaseModel):
    id: str
    duration_ms: int = PRICE_TRANSITION_MS
    elapsed_ms: float = 0


class RuntimeStepState(BaseModel):
    price_transition: PriceTransitionState | None = None
    calorie_mode: Literal["guess", "compare"] | None = None
    calorie_products: list[CalorieCard] = Field(default_factory=list)
    calorie_reveal: list[CalorieReveal] = Field(default_factory=list)
    calorie_results: list[CalorieResult] = Field(default_factory=list)
    price_mode: Literal["guess", "compare"] | None = None
    price_products: list[PriceCard] = Field(default_factory=list)
    price_reveal: list[PriceReveal] = Field(default_factory=list)
    price_results: list[PriceResult] = Field(default_factory=list)
    id: str
    title: str
    body: str | None = None
    body_large: bool = False
    # Lets the TV keep room for the note without knowing it.
    has_reveal_note: bool = False
    evaluation_type: str = ""
    evaluation_points: int = 0
    evaluation_answer: Any = None
    max_points: int = 0
    input_enabled: bool = False
    input_kind: PlayerInputKind = PlayerInputKind.NONE
    input_prompt: str | None = None
    input_placeholder: str | None = None
    input_options: list[str] = Field(default_factory=list)
    slider_min: float | None = None
    slider_max: float | None = None
    slider_step: float | None = None
    map: MapInputConfig | None = None
    media: RuntimeMediaState | None = None
    timer: RuntimeTimerState = Field(default_factory=RuntimeTimerState)


class RuntimeRoundState(BaseModel):
    id: str
    title: str | None = None
    number: int
    total: int
    step_number: int = 1
    step_total: int = 1


class RuntimeStepItemState(BaseModel):
    type_: Literal["step"] = "step"
    step: RuntimeStepState


class RuntimeRoundIntroItemState(BaseModel):
    type_: Literal["round_intro"] = "round_intro"
    round: RuntimeRoundState
    duration_seconds: float = 5.0


RuntimeItemState = RuntimeStepItemState | RuntimeRoundIntroItemState


class NextHostActionState(BaseModel):
    kind: Literal[
        "answer_reveal",
        "next_question",
        "round_intro",
        "finale",
        "blocked_review",
        "reactivate_buzzers",
    ]
    title: str | None = None
    disabled: bool = False


class RuntimeLobbyState(BaseModel):
    run_id: str | None = None
    definition_title: str | None = None
    game_type: str = "trivia"
    id: str
    join_code: str
    definition_id: str | None = None
    host_enabled: bool = True
    starter_id: str | None = None
    host_id: str | None = None
    state: GameState
    phase: str = "waiting"
    current_step: int = 0


class RevealedSubmission(BaseModel):
    player_id: str
    value: Any


class RevealedAnswer(BaseModel):
    value: Any


class SubmissionItem(BaseModel):
    player_id: str
    value: Any
    reviewed: bool = False


class StepResult(BaseModel):
    """What one player answered and earned, public once the answer is revealed."""

    player_id: str
    value: Any = None
    # None until the host has judged the answer.
    points: int | None = None


class DrawingVoteItem(BaseModel):
    id: str
    label: str
    value: Any
    player_id: str | None = None
    player_name: str | None = None
    vote_count: int = 0
    points_awarded: int = 0


class RuntimeSnapshotEvent(BaseEvent):
    drawing_game: DrawingGameView | None = None
    drawing_private: dict[str, DrawingGameView] = Field(default_factory=dict)
    type_: str = Event.RUNTIME_SNAPSHOT
    revision: int = 0
    lobby: RuntimeLobbyState
    theme: DefinitionTheme | None = None
    players: list[Player] = Field(default_factory=list)
    active_item: RuntimeItemState | None = None
    next_item: RuntimeItemState | None = None
    next_host_action: NextHostActionState | None = None
    active_round: RuntimeRoundState | None = None
    active_step: RuntimeStepState | None = None
    review_step_index: int | None = None
    reviewing_history: bool = False
    can_review_previous: bool = False
    can_review_next: bool = False
    display_phase: str = "question_active"
    scoreboard_visible: bool = False
    buzzer_active: bool = False
    buzzed_player_id: str | None = None
    disabled_buzzer_player_ids: list[str] = Field(default_factory=list)
    submitted_player_ids: list[str] = Field(default_factory=list)
    price_ready_player_ids: list[str] = Field(default_factory=list)
    price_reveal_remaining_seconds: float | None = None
    price_reveal_speed: float = 1.0
    submission_count: int = 0
    pending_review_count: int = 0
    drawing_items: list[DrawingVoteItem] = Field(default_factory=list)
    drawing_owner_ids: list[str] = Field(default_factory=list)
    own_drawing_id: str | None = None
    drawing_voted_player_ids: list[str] = Field(default_factory=list)
    drawing_vote_count: int = 0
    revealed_submission: RevealedSubmission | None = None
    revealed_answer: RevealedAnswer | None = None
    host_answer: RevealedAnswer | None = None
    revealed_note: str | None = None
    host_note: str | None = None
    submissions: list[SubmissionItem] = Field(default_factory=list)
    step_results: list[StepResult] = Field(default_factory=list)
    end_game: EndGameState | None = None


class RuntimePatchEvent(BaseEvent):
    type_: str = Event.RUNTIME_PATCH
    base_revision: int
    revision: int
    changes: dict[str, Any] = Field(default_factory=dict)


class SubmissionsUpdatedEvent(BaseEvent):
    type_: str = Event.SUBMISSIONS_UPDATED
    items: list[SubmissionItem] = Field(default_factory=list)


class RevealedSubmissionEvent(BaseEvent):
    type_: str = Event.REVEALED_SUBMISSION
    submission: RevealedSubmission | None = None


class ResyncRequestEvent(BaseEvent):
    type_: str = Event.RESYNC_REQUEST
    last_revision: int | None = None


class RevealEndGameEvent(BaseEvent):
    type_: str = Event.REVEAL_END_GAME


class AdvanceEndGameStageEvent(BaseEvent):
    type_: str = Event.ADVANCE_END_GAME_STAGE


class MediaPlaybackEvent(BaseEvent):
    type_: str = Event.MEDIA_PLAYBACK
    paused: bool | None = None
    restart: bool = False
    volume: float | None = None


class ToggleEndGameAutoplayEvent(BaseEvent):
    type_: str = Event.TOGGLE_END_GAME_AUTOPLAY
    enabled: bool


ALLOWED_REACTION_VALUES = ("😂", "🔥", "👏", "😱", "💩", "🤮")
ReactionValue = Literal["😂", "🔥", "👏", "😱", "💩", "🤮"]


class PlayerReactionEvent(BaseEvent):
    type_: str = Event.PLAYER_REACTION
    player_id: str
    reaction: ReactionValue
    instance_id: str
    emitted_at: float


class FinalStandingEntry(BaseModel):
    player_id: str
    name: str
    score: int
    place: int
    avatar_kind: str | None = None
    avatar_preset_key: str | None = None
    avatar_url: str | None = None


class EndGameStatCard(BaseModel):
    answer_counts: dict[str, int] = Field(default_factory=dict)
    correct_counts: dict[str, int] = Field(default_factory=dict)
    id: str
    label: str
    winner_player_ids: list[str] = Field(default_factory=list)
    value: float | int
    unit: str | None = None
    description: str | None = None
    emoji: str | None = None
    headline: str | None = None
    reaction_key: str | None = None


class EndGameState(BaseModel):
    revealed: bool = False
    sequence_stage: str = "podium"
    autoplay_enabled: bool = False
    final_standings: list[FinalStandingEntry] = Field(default_factory=list)
    podium: list[FinalStandingEntry] = Field(default_factory=list)
    stats_cards: list[EndGameStatCard] = Field(default_factory=list)
    highlight_card_ids: list[str] = Field(default_factory=list)
