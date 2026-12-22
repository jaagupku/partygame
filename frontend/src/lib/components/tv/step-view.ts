import type { WaitingAction } from '#lib/waiting-players.js';
import { formatRevealValue, isOptionRevealStep, isOrderingRevealStep } from '#lib/reveal-format.js';
import { productAnswer } from './product-view.js';

export type StepLayout =
	'drawing' | 'map' | 'product' | 'options' | 'order' | 'number' | 'media' | 'buzzer' | 'question';

/** Which board shows a question. Number questions change board on the reveal, on purpose. */
export function stepLayout(step: RuntimeStepState, reveal: boolean, answer: unknown): StepLayout {
	if (step.price_mode || step.calorie_mode) return 'product';
	if (step.input_kind === 'drawing') return 'drawing';
	if (step.input_kind === 'map' && step.map) return 'map';
	if (hasOptions(step)) return 'options';
	if (step.input_kind === 'ordering' && step.input_options.length) return 'order';
	if (
		reveal &&
		step.input_kind === 'number' &&
		(step.evaluation_type === 'closest_number' || step.evaluation_type === 'exact_number') &&
		toNumber(answer) !== null
	)
		return 'number';
	if (step.media?.type_ === 'image' || step.media?.type_ === 'video') return 'media';
	if (step.input_kind === 'buzzer' || step.media?.type_ === 'audio') return 'buzzer';
	return 'question';
}

export const hasOptions = (step: RuntimeStepState) =>
	(step.input_kind === 'radio' || step.input_kind === 'checkbox') && step.input_options.length > 0;

export function toNumber(value: unknown): number | null {
	if (value === null || value === undefined || value === '') return null;
	const number = Number(value);
	return Number.isFinite(number) ? number : null;
}

/** An answer sent as a list, or as the JSON text of one. */
export function toList(value: unknown): string[] {
	if (Array.isArray(value)) return value.map(String);
	if (typeof value === 'string' && value.startsWith('[')) {
		try {
			const parsed: unknown = JSON.parse(value);
			if (Array.isArray(parsed)) return parsed.map(String);
		} catch {
			// Plain text that happens to start with a bracket.
		}
	}
	return value === null || value === undefined || value === '' ? [] : [String(value)];
}

/** Players grouped by the option they chose. */
export function pickedBy(results: StepResult[], players: Map<string, Player>) {
	const picks = new Map<string, Player[]>();
	for (const result of results) {
		const player = players.get(result.player_id);
		if (!player) continue;
		for (const option of toList(result.value)) {
			picks.set(option, [...(picks.get(option) ?? []), player]);
		}
	}
	return picks;
}

/** The order to show: as asked, or the right one on the reveal. Repeated items keep their own index. */
export function shownOrder(options: string[], answer: unknown, reveal: boolean): number[] {
	const all = options.map((_, index) => index);
	if (!reveal) return all;
	const left = [...all];
	const order: number[] = [];
	for (const item of toList(answer)) {
		const at = left.findIndex((index) => options[index] === item);
		if (at >= 0) order.push(...left.splice(at, 1));
	}
	return [...order, ...left];
}

export function toPoint(value: unknown): MapPoint | null {
	if (typeof value === 'string') {
		try {
			return toPoint(JSON.parse(value));
		} catch {
			return null;
		}
	}
	if (!value || typeof value !== 'object') return null;
	const { lat, lng } = value as Partial<MapPoint>;
	const point = { lat: Number(lat), lng: Number(lng) };
	return lat != null && lng != null && Number.isFinite(point.lat) && Number.isFinite(point.lng)
		? point
		: null;
}

export function toMapAnswer(value: unknown): MapDistanceAnswer | null {
	if (!value || typeof value !== 'object') return null;
	const answer = value as Partial<MapDistanceAnswer>;
	const point = toPoint(answer.correct_point);
	if (!point) return null;
	return {
		correct_point: point,
		scoring_mode: answer.scoring_mode ?? 'bands',
		max_points: Number(answer.max_points ?? 0),
		zero_distance_m: answer.zero_distance_m ?? null,
		full_credit_distance_m: answer.full_credit_distance_m ?? null,
		bands: Array.isArray(answer.bands) ? answer.bands : []
	};
}

export function distanceMeters(a: MapPoint, b: MapPoint): number {
	const rad = Math.PI / 180;
	const h =
		Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
		Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
	return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatMeters(meters: number, locale: string): string {
	const km = meters >= 1000;
	const value = km ? meters / 1000 : meters;
	return `${new Intl.NumberFormat(locale, { maximumFractionDigits: km && value < 10 ? 1 : 0 }).format(value)} ${km ? 'km' : 'm'}`;
}

/** A player's answer as text. Pins read as the distance to the right place once that is known. */
export function playerAnswer(
	step: RuntimeStepState,
	value: unknown,
	locale: string,
	place?: MapPoint | null
): string {
	if (value === null || value === undefined || value === '') return '–';
	if (step.price_mode || step.calorie_mode) return productAnswer(step, value, locale);
	if (step.input_kind === 'map') {
		const point = toPoint(value);
		return point && place
			? formatMeters(distanceMeters(point, place), locale)
			: formatRevealValue(point ?? value);
	}
	const amount = step.input_kind === 'number' ? toNumber(value) : null;
	return amount === null
		? formatRevealValue(value)
		: new Intl.NumberFormat(locale, {
				maximumFractionDigits: 6,
				useGrouping: 'min2'
			}).format(amount);
}

/** Text that shows right answers on the reveal instead of a board of its own. */
export function plainAnswer(step: RuntimeStepState, value: unknown): boolean {
	return (
		value !== null &&
		value !== undefined &&
		value !== '' &&
		!isOptionRevealStep(step) &&
		!isOrderingRevealStep(step)
	);
}

export type Waiting = { action?: WaitingAction; players: Player[] };
