<script lang="ts">
	// Shared look for /tutors, /tutors/<dialect> and /tutors/<slug>.
	let { children } = $props();
</script>

{@render children()}

<style>
	:global(.tutors-page) {
		padding: 2.5rem clamp(1rem, 3vw, 2.5rem) 4rem;
		color: var(--text1);
	}
	:global(.tutors-page .head) {
		margin-bottom: 1.5rem;
	}
	:global(.tutors-page .eyebrow) {
		font-size: 0.7rem;
		font-weight: 700;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--text2);
	}
	:global(.tutors-page .eyebrow a:hover) {
		text-decoration: underline;
	}
	:global(.tutors-page h1) {
		margin-top: 0.35rem;
		font-size: clamp(1.6rem, 4vw, 2.2rem);
		font-weight: 700;
		line-height: 1.2;
	}
	:global(.tutors-page .lede) {
		margin-top: 0.75rem;
		max-width: 44rem;
		color: var(--text2);
		line-height: 1.55;
	}
	:global(.tutors-page .tutor-grid) {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 30rem), 1fr));
		gap: 1rem;
		align-items: start;
	}
	:global(.tutors-page .block) {
		margin-top: 3rem;
		max-width: 60rem;
	}
	:global(.tutors-page .block h2) {
		margin-bottom: 1rem;
		font-size: 1.3rem;
		font-weight: 700;
	}
	:global(.tutors-page .steps) {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
		gap: 1rem;
	}
	:global(.tutors-page .steps li) {
		display: flex;
		gap: 0.8rem;
	}
	:global(.tutors-page .step-n) {
		display: grid;
		place-items: center;
		flex-shrink: 0;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 50%;
		background: var(--brand, #0ea5e9);
		color: #fff;
		font-weight: 700;
	}
	:global(.tutors-page .steps h3),
	:global(.tutors-page .panel h3) {
		font-weight: 700;
	}
	:global(.tutors-page .steps p),
	:global(.tutors-page .panel p) {
		margin-top: 0.25rem;
		color: var(--text2);
		line-height: 1.55;
	}
	:global(.tutors-page .split) {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
		gap: 1rem;
	}
	:global(.tutors-page .panel) {
		padding: 1.1rem 1.25rem;
		border-radius: 1rem;
		border: 2px solid var(--tile5);
		background: var(--tile3);
	}
	:global(.tutors-page .panel h3 a),
	:global(.tutors-page .note a),
	:global(.tutors-page .teach a),
	:global(.tutors-page .empty-links a),
	:global(.tutors-page .related a) {
		font-weight: 600;
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	:global(.tutors-page .note) {
		margin-top: 1rem;
		color: var(--text2);
		line-height: 1.55;
	}
	:global(.tutors-page .faq) {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	:global(.tutors-page .faq details) {
		padding: 0.85rem 1.1rem;
		border-radius: 0.9rem;
		border: 2px solid var(--tile5);
		background: var(--tile3);
	}
	:global(.tutors-page .faq summary) {
		cursor: pointer;
		font-weight: 600;
	}
	:global(.tutors-page .faq details p) {
		margin-top: 0.5rem;
		color: var(--text2);
		line-height: 1.55;
	}
	:global(.tutors-page .empty) {
		padding: 2rem 1.5rem;
		border-radius: 1.25rem;
		border: 2px dashed var(--tile5);
		background: var(--tile3);
		text-align: center;
	}
	:global(.tutors-page .empty h2) {
		font-size: 1.2rem;
		font-weight: 700;
	}
	:global(.tutors-page .empty p) {
		margin-top: 0.4rem;
		color: var(--text2);
	}
	:global(.tutors-page .empty-links) {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
		margin-top: 0.9rem;
	}
	:global(.tutors-page .teach) {
		margin-top: 2.5rem;
		font-size: 0.9rem;
		color: var(--text2);
	}
</style>
