/** Whole seconds left, ticking locally between server updates. Call during component setup. */
export function useCountdown(source: () => { seconds: number; paused: boolean }) {
	let left = $state(0);
	$effect.pre(() => {
		left = Math.max(0, Math.ceil(source().seconds));
	});
	$effect(() => {
		if (source().paused || left <= 0) return;
		const timer = setTimeout(() => (left = Math.max(0, left - 1)), 1000);
		return () => clearTimeout(timer);
	});
	return {
		get left() {
			return left;
		}
	};
}
