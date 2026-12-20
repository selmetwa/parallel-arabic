<script lang="ts">
	import DialectLanding from '$lib/components/DialectLanding.svelte';

	import type { PracticeWord } from '$lib/types/words';
	import type { TutorLink } from '$lib/constants/tutors';

	let {
		data
	}: {
		data: { hasPhrases: boolean; hasWords: boolean; practiceWords: (PracticeWord & { slug: string })[]; learners: number; tutors: TutorLink[] };
	} = $props();
</script>

<DialectLanding
	dialect="egyptian-arabic"
	hasPhrases={data.hasPhrases}
	hasWords={data.hasWords}
	practiceWords={data.practiceWords}
	learners={data.learners}
	tutors={data.tutors}
/>
