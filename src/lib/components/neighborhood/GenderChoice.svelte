<script lang="ts">
	import type { Gender } from '$lib/neighborhood/chapters';
	import Panel from './Panel.svelte';

	interface Props {
		onPick: (gender: Exclude<Gender, null>) => void;
	}

	let { onPick }: Props = $props();
</script>

<Panel title="One question first" titleArabic="سؤال صغير">
	<p>
		In Arabic, people talk to a man and a woman a little differently: <span lang="ar" dir="rtl">إنت عايز</span>
		(<em>inta 'ayez</em>) to a man, <span lang="ar" dir="rtl">إنتي عايزة</span> (<em>inti 'ayza</em>) to a woman. How should
		the neighbors talk to you?
	</p>
	<div class="choices">
		<button type="button" class="nb-primary" onclick={() => onPick('m')}>As a man</button>
		<button type="button" class="nb-primary" onclick={() => onPick('f')}>As a woman</button>
		<button type="button" class="nb-btn" onclick={() => onPick('x')}>Rather not say</button>
	</div>
	<p class="nb-note">"Rather not say" uses the forms for a man, the way most courses teach.</p>
</Panel>

<style>
	.choices {
		display: grid;
		gap: 0.5rem;
	}
	[lang='ar'] {
		font-size: 1.15em;
	}
</style>
