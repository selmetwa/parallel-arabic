<script lang="ts">
	import { ARABIC_KEY_ROWS, keyGlyph } from '$lib/helpers/diary-text';

	/**
	 * On-screen Arabic keyboard for the Daily Diary editor (standard layout, the same one the
	 * physical keys follow). Keys never take focus, so the editor's cursor stays put.
	 */
	let { ontype, onbackspace }: { ontype: (text: string) => void; onbackspace: () => void } = $props();

	let shift = $state(false);

	function press(base: string, shifted: string | undefined) {
		ontype(shift ? (shifted ?? base) : base);
		shift = false;
	}

	const keepFocus = (e: MouseEvent) => e.preventDefault();
</script>

<div class="keys" dir="ltr" role="group" aria-label="Arabic keyboard">
	{#each ARABIC_KEY_ROWS as row, r (r)}
		<div class="row">
			{#each row as key (key.code)}
				{@const out = shift ? (key.shift ?? key.base) : key.base}
				<button type="button" class="key" onmousedown={keepFocus} onclick={() => press(key.base, key.shift)} aria-label={out}>
					<span class="ar" dir="rtl">{keyGlyph(out)}</span>
					<span class="en">{key.label}</span>
				</button>
			{/each}
		</div>
	{/each}
	<div class="row">
		<button
			type="button"
			class={['key', 'wide', { on: shift }]}
			onmousedown={keepFocus}
			onclick={() => (shift = !shift)}
			aria-pressed={shift}
		>
			⇧ Shift
		</button>
		<button type="button" class="key space" onmousedown={keepFocus} onclick={() => ontype(' ')}>space</button>
		<button type="button" class="key wide" onmousedown={keepFocus} onclick={onbackspace} aria-label="Backspace">⌫</button>
	</div>
</div>

<style>
	.keys {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		margin-top: 0.75rem;
		user-select: none;
	}
	.row {
		display: flex;
		justify-content: center;
		gap: 0.3rem;
	}
	.key {
		flex: 1 1 0;
		min-width: 0;
		max-width: 4.5rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		padding: 0.35rem 0.1rem;
		border-radius: 0.55rem;
		border: 1px solid var(--tile5);
		border-bottom-width: 3px;
		background: var(--tile4);
		color: var(--text1);
		font-weight: 600;
		touch-action: manipulation;
	}
	.key:active {
		background: var(--tile5);
		transform: translateY(1px);
	}
	.ar {
		font-size: 1.25rem;
		line-height: 1.3;
	}
	.en {
		font-size: 0.65rem;
		color: var(--text3, var(--text2));
		text-transform: uppercase;
	}
	.wide {
		flex: 1.6 1 0;
		max-width: 8rem;
		font-size: 0.85rem;
	}
	.space {
		flex: 5 1 0;
		max-width: 26rem;
		font-size: 0.85rem;
		color: var(--text2);
	}
	.on {
		border-color: #22c55e;
		background: rgba(34, 197, 94, 0.15);
	}
</style>
