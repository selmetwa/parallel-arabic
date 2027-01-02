import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { DIARY_PROMPTS, promptForDay } from '$lib/constants/diary';
import { isDialect } from '$lib/constants/dialects';
import { localDayKey } from '$lib/helpers/streak';
import { listDiaryEntries } from '$lib/server/diary';
import { listTutorNoteWords } from '$lib/server/tutor-notes/store';
import { grammarFromNotes } from '$lib/helpers/diary-grammar';

export const load: PageServerLoad = async ({ parent }) => {
	const { session, user, isSubscribed, targetDialect } = await parent();
	if (!session || !user) throw redirect(302, '/login');

	const today = localDayKey(Date.now(), user.timezone);
	const [entries, notes] = isSubscribed
		? await Promise.all([listDiaryEntries(user.id), listTutorNoteWords(user.id)])
		: [[], []];
	const todayEntry = entries.find((e) => e.dayKey === today) ?? null;

	return {
		isSubscribed: Boolean(isSubscribed),
		today,
		// Today's saved choice (null = free write), else the suggested prompt of the day.
		prompt: todayEntry ? todayEntry.prompt : promptForDay(today),
		prompts: DIARY_PROMPTS,
		todayEntry,
		pastEntries: entries.filter((e) => e.dayKey !== today),
		defaultDialect: todayEntry?.dialect ?? (isDialect(targetDialect) ? targetDialect : 'egyptian-arabic'),
		// Grammar points from the learner's Tutor Notes, newest first, to try in the entry.
		grammar: grammarFromNotes(notes).slice(0, 30)
	};
};
