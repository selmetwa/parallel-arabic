// For full-screen `position: fixed` layers that hold a text field.
// iOS doesn't shrink 100dvh for the on-screen keyboard: it pans the page instead and the
// field ends up under the keyboard. This sizes the layer to the visual viewport (the part
// above the keyboard), so its scroll area shrinks, then brings the focused field into view.
// Pass `false` to turn it off, e.g. for a layer that is only sometimes fixed.

export function fitVisualViewport(node: HTMLElement, enabled: boolean = true) {
	let stop: (() => void) | null = null;

	function start() {
		const vv = window.visualViewport;
		if (!vv) return;
		const sync = () => {
			node.style.top = `${vv.offsetTop}px`;
			node.style.height = `${vv.height}px`;
			const el = document.activeElement;
			if ((el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) && node.contains(el)) {
				requestAnimationFrame(() => el.scrollIntoView({ block: 'nearest' }));
			}
		};
		sync();
		vv.addEventListener('resize', sync);
		vv.addEventListener('scroll', sync);
		stop = () => {
			vv.removeEventListener('resize', sync);
			vv.removeEventListener('scroll', sync);
			node.style.top = '';
			node.style.height = '';
			stop = null;
		};
	}

	if (enabled) start();

	return {
		update(next: boolean = true) {
			if (next && !stop) start();
			else if (!next) stop?.();
		},
		destroy() {
			stop?.();
		}
	};
}
