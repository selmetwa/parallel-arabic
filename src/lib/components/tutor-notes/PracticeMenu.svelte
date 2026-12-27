<script lang="ts">
	import { resolve } from '$app/paths';
	import { gameHref, getGame } from '$lib/constants/games';
	import { trackEvent } from '$lib/analytics';
	import { QUIZ_MIN_WORDS } from '$lib/helpers/tutor-notes-practice';

	interface Props {
		/** A note id, or 'all' for every note's words. */
		notesId: string;
		/** For 'all': which dialect's notes the games use. */
		dialect?: string;
		wordCount: number;
		review?: { inDeck: number; due: number } | null;
		hasStory?: boolean;
		lastQuiz?: { score: number; total: number } | null;
	}

	let { notesId, dialect, wordCount, review = null, hasStory = false, lastQuiz = null }: Props = $props();

	const all = $derived(notesId === 'all');
	const GAME_SLUGS = ['memory-pairs', 'speed-round', 'listen-and-spell', 'word-scramble'];
	const games = $derived(
		GAME_SLUGS.flatMap((slug) => {
			const g = getGame(slug);
			if (!g) return [];
			return [{ slug, name: g.name, emoji: g.emoji, path: gameHref(slug) }];
		})
	);
	const gameQuery = $derived(new URLSearchParams(dialect ? { notes: notesId, dialect } : { notes: notesId }).toString());
	const quizQuery = $derived(all && dialect ? `?dialect=${encodeURIComponent(dialect)}` : '');

	const track = (kind: string) => () => trackEvent('tutor_notes_practice_opened', { kind, all });
</script>

<section class="practice" aria-labelledby="practice-title">
	<h2 id="practice-title">Practise these words</h2>
	<p class="sub">Short ways to go over your {wordCount} words, any time.</p>

	<div class="cards">
		{#if wordCount >= QUIZ_MIN_WORDS}
			<a
				class="card"
				href="{all ? resolve('/notes/words/quiz') : resolve('/notes/[id]/quiz', { id: notesId })}{quizQuery}"
				onclick={track('quiz')}
			>
				<span class="icon" aria-hidden="true">✅</span>
				<span class="name">5-minute quiz</span>
				<span class="desc">
					{lastQuiz ? `Last time: ${lastQuiz.score} of ${lastQuiz.total}` : 'Meanings, Arabic and listening. 10 questions.'}
				</span>
			</a>
		{/if}
		{#if !all}
			<a class="card" href={resolve('/notes/[id]/story', { id: notesId })} onclick={track('story')}>
				<span class="icon" aria-hidden="true">📖</span>
				<span class="name">{hasStory ? 'Read your story' : 'A short story'}</span>
				<span class="desc">A few lines that use the words that fit, with questions after.</span>
			</a>
			<a class="card" href="{resolve('/tutor')}?session={notesId}" onclick={track('tutor')}>
				<span class="icon" aria-hidden="true">💬</span>
				<span class="name">Talk with the AI Tutor</span>
				<span class="desc">A conversation that sticks to these words and grammar.</span>
			</a>
			<a class="card" href={resolve('/notes/[id]/sheet', { id: notesId })} onclick={track('sheet')}>
				<span class="icon" aria-hidden="true">🗒️</span>
				<span class="name">Sheet for your next class</span>
				<span class="desc">Everything on one page, with the words you keep missing. Prints well.</span>
			</a>
		{/if}
	</div>

	<h3>Games with these words</h3>
	<div class="games">
		{#each games as g (g.slug)}
			<a class="game" href="{resolve(g.path)}?{gameQuery}" onclick={track(g.slug)}>
				<span aria-hidden="true">{g.emoji}</span>
				{g.name}
			</a>
		{/each}
	</div>

	{#if review && review.inDeck > 0}
		<p class="review">
			{review.inDeck} of these words are in your review deck{#if review.due > 0}, {review.due} due now{/if}.
			<a href={resolve('/review')}>Go to Review</a>
		</p>
	{/if}
</section>

<style>
	.practice {
		margin: 1.5rem 0;
	}
	h2 {
		font-size: 1.1rem;
		font-weight: 700;
	}
	h3 {
		margin: 1.25rem 0 0.5rem;
		font-size: 0.95rem;
		font-weight: 700;
	}
	.sub {
		margin: 0.2rem 0 0.85rem;
		font-size: 0.9rem;
		color: var(--text2);
	}
	.cards {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
		gap: 0.6rem;
	}
	.card {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		padding: 0.9rem 1rem;
		border-radius: 1rem;
		border: 2px solid var(--tile5);
		border-bottom-width: 4px;
		background: var(--tile3);
		color: var(--text1);
		text-decoration: none;
		transition: background 0.15s ease;
	}
	.card:hover {
		background: var(--tile4);
	}
	.card:focus-visible,
	.game:focus-visible {
		outline: 2px solid var(--text1);
		outline-offset: 3px;
	}
	.icon {
		font-size: 1.3rem;
		line-height: 1;
	}
	.name {
		font-weight: 800;
	}
	.desc {
		font-size: 0.85rem;
		color: var(--text2);
	}
	.games {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.game {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		padding: 0.5rem 0.9rem;
		border-radius: 100px;
		border: 2px solid var(--tile5);
		background: var(--tile2);
		font-size: 0.9rem;
		font-weight: 700;
		color: var(--text1);
	}
	.game:hover {
		background: var(--tile3);
	}
	.review {
		margin-top: 1rem;
		font-size: 0.88rem;
		color: var(--text2);
	}
	.review a {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
</style>
