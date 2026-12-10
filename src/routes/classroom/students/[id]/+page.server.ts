import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getClassroomAccess, classroomUser } from '$lib/server/classroom/access';
import { listAssignments, listSessions } from '$lib/server/classroom/store';
import { wordStats, type AssignmentResult } from '$lib/classroom/metrics';
import { buildSheet } from '$lib/classroom/sheet';

export const load: PageServerLoad = async ({ locals, params }) => {
	const user = classroomUser(locals);
	const access = await getClassroomAccess(user?.id, params.id);
	if (!access || access.role !== 'tutor' || access.row.status === 'removed') error(404, 'Student not found');

	const [sessions, assignments] = await Promise.all([listSessions(access.row.id), listAssignments(access.row.id)]);
	const results = assignments.flatMap((a) => (a.result ? [a.result as AssignmentResult] : []));

	return {
		student: {
			id: access.row.id,
			name: access.row.name,
			dialect: access.row.dialect,
			status: access.row.status,
			joinedAt: access.row.joined_at,
			inviteToken: access.row.status === 'pending' ? access.row.invite_token : null
		},
		sessions: sessions.map((s) => ({
			id: s.id,
			title: s.title,
			date: s.session_date ?? s.created_at,
			saved: !!s.selection,
			wordCount: s.word_count ?? buildSheet(s.extraction.items, s.selection).wordCount
		})),
		words: wordStats(sessions, results).map((w) => ({
			arabic: w.item.arabicTashkeel || w.item.arabic,
			english: w.item.english,
			transliteration: w.item.transliteration,
			sessionId: w.sessionId,
			right: w.right,
			wrong: w.wrong
		})),
		grammar: sessions.flatMap((s) =>
			buildSheet(s.extraction.items, s.selection).grammar.map((g) => ({
				sessionId: s.id,
				sessionTitle: s.title,
				title: g.concept.english,
				explanation: g.concept.explanation,
				examples: (g.sentences.length ? g.sentences : [g.concept]).map((e) => ({
					arabic: e.arabicTashkeel || e.arabic,
					english: e.english
				}))
			}))
		),
		assignments: assignments.map((a) => ({
			id: a.id,
			kind: a.kind,
			title: a.title,
			status: a.status,
			score: a.result ? `${a.result.score}/${a.result.total}` : null,
			createdAt: a.created_at,
			doneAt: a.done_at
		}))
	};
};
