<script lang="ts">
	import { resolve } from '$app/paths';

	interface Props {
		/** Page the CTA sits on, saved with the waitlist entry. */
		source: 'about' | 'features';
	}

	let { source }: Props = $props();
</script>

<aside class="tutors-cta" aria-labelledby="tutors-cta-title">
	<div class="copy">
		<p class="eyebrow">For tutors <span class="beta">Beta</span></p>
		<h2 id="tutors-cta-title">Teach Arabic? Turn your class notes into homework.</h2>
		<p class="body">
			Classroom turns the doc you write during class into a lesson sheet, graded practice and a
			report on how each student did. Free for tutors and their students.
		</p>
	</div>
	<a href="{resolve('/for-tutors')}?ref={source}" class="btn">
		Join the tutor beta <span aria-hidden="true">→</span>
	</a>
</aside>

<style>
	.tutors-cta {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
		border-radius: 1.5rem;
		border: 1px solid var(--tile4);
		border-left: 4px solid var(--brand);
		background: var(--tile2);
		padding: clamp(1.5rem, 1rem + 2vw, 2.5rem);
	}
	@media (min-width: 1024px) {
		.tutors-cta {
			flex-direction: row;
			align-items: center;
			justify-content: space-between;
			gap: 2.5rem;
		}
	}
	.eyebrow {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--text2);
	}
	.beta {
		border-radius: 999px;
		border: 1.5px solid var(--brand);
		padding: 0.05rem 0.55rem;
		font-size: 0.7rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--text1);
	}
	h2 {
		margin-top: 0.6rem;
		font-size: clamp(1.4rem, 1.1rem + 1.2vw, 2rem);
		font-weight: 600;
		line-height: 1.15;
		letter-spacing: -0.02em;
		color: var(--text1);
		text-wrap: balance;
	}
	.body {
		margin-top: 0.6rem;
		max-width: 40rem;
		line-height: 1.6;
		color: var(--text2);
	}
	.btn {
		--lip: color-mix(in srgb, var(--text1) 70%, #000);
		flex-shrink: 0;
		align-self: flex-start;
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		border-radius: 999px;
		padding: 0.9rem 1.5rem;
		font-weight: 600;
		background: var(--text1);
		color: var(--tile1);
		box-shadow: 0 4px 0 var(--lip);
		transition: transform 0.15s ease;
	}
	@media (min-width: 1024px) {
		.btn {
			align-self: center;
		}
	}
	.btn:hover {
		transform: translateY(-2px);
	}
	.btn:focus-visible {
		outline: 2px solid var(--text1);
		outline-offset: 3px;
	}
</style>
