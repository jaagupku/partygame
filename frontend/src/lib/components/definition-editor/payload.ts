import { normalizeDefinitionTheme } from '#lib/theme.js';
import { canEnlargeBody, DEFAULT_MAP_CONFIG, getRevealNote, normalizeAnswer } from './helpers';

export function createDefinitionId(title: string) {
	const slug = title
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '_')
		.replace(/^_+|_+$/g, '')
		.slice(0, 48);
	return `${slug || 'definition'}_${Date.now().toString(36)}`;
}

/** The first of `base`, `base_2`, `base_3` … that is not taken. The server refuses equal IDs. */
export function freeId(base: string, taken: Iterable<string>) {
	const used = new Set(taken);
	let id = base;
	for (let number = 2; used.has(id); number += 1) id = `${base}_${number}`;
	return id;
}

/** The game as the server takes it: trimmed, and without settings its answer types do not use. */
export function buildDefinitionPayload(
	draft: GameDefinition,
	definitionId: string
): GameDefinition {
	return {
		id: definitionId,
		title: draft.title.trim(),
		description: draft.description?.trim() || undefined,
		theme: normalizeDefinitionTheme(draft.theme),
		visibility: draft.visibility ?? 'private',
		rounds: draft.rounds.map((round) => ({
			id: round.id.trim(),
			title: round.title?.trim() || undefined,
			steps: round.steps.map((step) => ({
				id: step.id.trim(),
				title: step.title.trim(),
				body: step.body?.trim() || undefined,
				body_large: (step.body_large && canEnlargeBody(step)) || undefined,
				reveal_note: getRevealNote(step) || undefined,
				timer: {
					seconds: step.timer.seconds ?? undefined,
					enforced: step.timer.enforced
				},
				player_input: {
					kind: step.player_input.kind,
					prompt: step.player_input.prompt?.trim() || undefined,
					placeholder: step.player_input.placeholder?.trim() || undefined,
					options: step.player_input.options.map((option) => option.trim()).filter(Boolean),
					min_value: step.player_input.min_value ?? undefined,
					max_value: step.player_input.max_value ?? undefined,
					step: step.player_input.step ?? undefined,
					map:
						step.player_input.kind === 'map'
							? (step.player_input.map ?? structuredClone(DEFAULT_MAP_CONFIG))
							: undefined
				},
				evaluation: {
					type_: step.evaluation.type_,
					points: step.evaluation.points,
					answer: normalizeAnswer(step),
					max_distance:
						step.evaluation.type_ === 'exact_text'
							? Math.max(0, Math.trunc(Number(step.evaluation.max_distance ?? 2)))
							: undefined,
					number_bands:
						step.evaluation.type_ === 'closest_number'
							? (step.evaluation.number_bands ?? [])
									.map((band) => ({
										distance: Math.max(0, Number(band.distance)),
										points: Math.max(0, Math.trunc(Number(band.points))),
										label: band.label?.trim() || undefined
									}))
									.filter((band) => Number.isFinite(band.distance) && Number.isFinite(band.points))
							: undefined
				},
				host_behavior: {
					reveal_answers: step.host_behavior.reveal_answers,
					show_submissions: step.host_behavior.show_submissions,
					allow_custom_points: step.host_behavior.allow_custom_points
				},
				media:
					step.media && step.media.src.trim()
						? step.media.type_ === 'image'
							? {
									type_: 'image',
									src: step.media.src.trim(),
									reveal: step.media.reveal,
									loop: step.media.loop,
									blur_amount: step.media.blur_amount,
									blur_circle_start_size: step.media.blur_circle_start_size,
									blur_circle_background: step.media.blur_circle_background,
									blur_circle_background_color: step.media.blur_circle_background_color,
									blur_reveal_curve: step.media.blur_reveal_curve,
									blur_circle_reveal_curve: step.media.blur_circle_reveal_curve,
									zoom_reveal_curve: step.media.zoom_reveal_curve,
									zoom_start: step.media.zoom_start,
									zoom_origin_x: step.media.zoom_origin_x,
									zoom_origin_y: step.media.zoom_origin_y
								}
							: {
									type_: step.media.type_,
									src: step.media.src.trim(),
									reveal: step.media.reveal,
									loop: step.media.loop,
									autoplay:
										step.media.type_ === 'video' ? (step.media.autoplay ?? true) : undefined,
									hide_youtube_title:
										step.media.type_ === 'video'
											? (step.media.hide_youtube_title ?? false)
											: undefined
								}
						: undefined
			}))
		}))
	};
}
