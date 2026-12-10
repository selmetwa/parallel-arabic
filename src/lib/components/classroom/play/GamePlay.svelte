<script lang="ts">
	import MemoryPairs from '$lib/components/games/MemoryPairs.svelte';
	import { getGame } from '$lib/constants/games';
	import { openGate } from '$lib/games/open-gate';
	import { isGameDialect } from '$lib/games/themes';
	import type { GameWord } from '$lib/games/word-pool';
	import type { ResultItem } from '$lib/classroom/metrics';
	import { stripArabicDiacritics } from '$lib/utils/arabic-normalization';

	interface Props {
		pairs: { arabic: string; english: string; transliteration: string }[];
		dialect: string;
		onDone: (items: ResultItem[]) => void;
	}

	let { pairs, dialect, onDone }: Props = $props();

	const game = getGame('memory-pairs');
	const pool: GameWord[] = $derived(
		pairs.map((p, i) => ({
			id: String(i),
			arabic: p.arabic,
			plain: stripArabicDiacritics(p.arabic),
			english: p.english,
			transliteration: p.transliteration,
			audioUrl: null
		}))
	);
	const gate = openGate();

	function finish(r: { words: { word: GameWord; misses: number }[] }) {
		onDone(
			r.words.map(({ word, misses }) => ({
				prompt: word.english,
				expected: word.arabic,
				given: misses ? `${misses} wrong ${misses === 1 ? 'flip' : 'flips'}` : 'Matched first time',
				correct: misses === 0,
				words: [word.arabic]
			}))
		);
	}
</script>

<p class="lead">Flip two cards at a time and match each Arabic word to its meaning.</p>
<MemoryPairs
	{pool}
	dialect={isGameDialect(dialect) ? dialect : 'egyptian-arabic'}
	{gate}
	signedIn={true}
	isSubscribed={true}
	accent={game?.accent ?? '#f59e0b'}
	deep={game?.deep ?? '#b45309'}
	onFinish={finish}
/>

<style>
	.lead {
		margin-bottom: 1rem;
		color: var(--text2);
	}
</style>
