import { choiceWinner, rankGuessResults } from '#lib/components/guessing/guess-reveal.js';
import { rankPriceResults } from '#lib/components/prices/price-reveal.js';
import type { Messages } from '#lib/i18n.js';

export type ProductView = {
	compare: boolean;
	reveal: boolean;
	heading: string;
	placeholder: string;
	unit: string;
	products: {
		id: string;
		title: string;
		detail: string;
		image: string;
		/** Euros or kcal, once revealed. */
		value?: number;
		source?: string;
	}[];
	winner?: string;
	/** Best guess first. */
	results: {
		id: string;
		points: number;
		value: number | null;
		choice: string | null;
		label: string;
	}[];
	format: (value: number) => string;
	formatTick: (value: number) => string;
};

/** A guess in euros or kcal, or the name of the product someone picked. */
export function productAnswer(step: RuntimeStepState, answer: unknown, locale: string): string {
	if ((step.calorie_mode ?? step.price_mode) === 'compare') {
		const cards = (step.calorie_mode ? step.calorie_products : step.price_products) ?? [];
		return cards.find((card) => card.id === answer)?.title ?? '–';
	}
	return productFormat(step, locale)(Number(answer));
}

function productFormat(step: RuntimeStepState, locale: string) {
	return new Intl.NumberFormat(
		locale,
		step.calorie_mode ? { maximumFractionDigits: 0 } : { style: 'currency', currency: 'EUR' }
	).format;
}

/** Price and calorie questions in one shape, so both games share the same screens. */
export function productView(
	step: RuntimeStepState,
	reveal: boolean,
	messages: Messages,
	locale: string
): ProductView {
	const calorie = Boolean(step.calorie_mode);
	const compare = (step.calorie_mode ?? step.price_mode) === 'compare';
	const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
	const wholeMoney = new Intl.NumberFormat(locale, {
		style: 'currency',
		currency: 'EUR',
		minimumFractionDigits: 0,
		maximumFractionDigits: 2
	});
	const format = productFormat(step, locale);
	const cards = (calorie ? step.calorie_products : step.price_products) ?? [];
	const values = new Map<string, number>(
		!reveal
			? []
			: calorie
				? (step.calorie_reveal ?? []).map((item) => [item.id, item.kcal])
				: (step.price_reveal ?? []).map((item) => [item.id, item.price_minor / 100])
	);
	const sources = new Map(
		(step.price_reveal ?? []).map((item) => [
			item.id,
			`${messages.priceGame.retailers[item.retailer as keyof typeof messages.priceGame.retailers] ?? item.retailer} · ${new Date(item.captured_at).toLocaleDateString(locale)}`
		])
	);
	const ranked = !reveal
		? []
		: calorie
			? rankGuessResults(step.calorie_results ?? [], !compare, (answer) =>
					Math.abs(Number(answer) - (step.calorie_reveal?.[0]?.kcal ?? NaN))
				)
			: rankPriceResults(step);
	const perDrink = step.calorie_products?.[0]?.basis === '100ml';
	return {
		compare,
		reveal: reveal && values.size > 0,
		heading: calorie
			? messages.calorieGame[compare ? 'compare' : 'guess']
			: messages.priceGame[compare ? 'compare' : 'guess'],
		placeholder: calorie ? '?' : '€ ?',
		unit: calorie ? messages.calorieGame[perDrink ? 'per100ml' : 'per100g'] : '',
		products: cards.map((card) => ({
			id: card.id,
			title: card.title,
			detail: card.detail && !card.title.includes(card.detail) ? card.detail : '',
			image: card.image_url,
			value: values.get(card.id),
			source: calorie ? 'Open Food Facts · CC BY-SA' : sources.get(card.id)
		})),
		winner: compare ? choiceWinner([...values].map(([id, value]) => ({ id, value }))) : undefined,
		results: ranked.map((result) => {
			const answered = result.answer !== null && result.answer !== undefined;
			const value = answered && !compare ? Number(result.answer) : null;
			return {
				id: result.player_id,
				points: result.points,
				value: value !== null && Number.isFinite(value) ? value : null,
				choice: answered && compare ? String(result.answer) : null,
				label: answered ? productAnswer(step, result.answer, locale) : '–'
			};
		}),
		format,
		formatTick: calorie ? number.format : wholeMoney.format
	};
}
