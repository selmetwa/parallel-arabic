import { json } from '@sveltejs/kit';
import { v4 as uuidv4 } from 'uuid';
import type { RequestHandler } from './$types';
import { getClassroomAccess, requireTutor } from '$lib/server/classroom/access';
import { capMessage, tutorHasCapacity } from '$lib/server/classroom/cap';
import {
	getSession,
	insertAssignment,
	listAssignments,
	listSessions,
	updateSession,
	type AssignmentKind,
	type SessionRow
} from '$lib/server/classroom/store';
import { generateSessionSentences, generateSessionStory, type SessionMaterial } from '$lib/server/classroom/generate';
import { buildTutorLesson, MAX_WORDS, MIN_WORDS } from '$lib/server/tutor-notes/build';
import { splitSelection } from '$lib/server/tutor-notes/prepare';
import { BUILD_TIMEOUT_MS } from '$lib/server/tutor-notes/store';
import { isAssignmentKind, kindInfo } from '$lib/classroom/kinds';
import { isSentence, keptItems } from '$lib/classroom/sheet';
import { missedOften, wordKey, wordStats, type AssignmentResult } from '$lib/classroom/metrics';

const CHAT_GOAL = 10;
const SPEAKING_COUNT = 8;

/** The kept words, grammar and sentences of a session; only the missed-often words when asked. */
async function material(session: SessionRow, scope: string): Promise<SessionMaterial> {
	const kept = keptItems(session.extraction.items, session.selection);
	let words = kept.filter((i) => i.kind === 'vocab' && !isSentence(i));
	if (scope === 'missed' && session.classroom_student_id) {
		const [sessions, assignments] = await Promise.all([
			listSessions(session.classroom_student_id),
			listAssignments(session.classroom_student_id)
		]);
		const results = assignments.flatMap((a) => (a.result ? [a.result as AssignmentResult] : []));
		const missed = new Set(wordStats(sessions, results).filter(missedOften).map((w) => wordKey(w.item.arabic)));
		words = words.filter((w) => missed.has(wordKey(w.arabic)));
	}
	return {
		dialect: session.dialect,
		words,
		concepts: kept.filter((i) => i.kind === 'concept'),
		sentences: kept.filter(isSentence)
	};
}

/** Builds the session's lesson once (the session row holds it); later lesson assignments reuse it. */
async function ensureLesson(session: SessionRow) {
	if (session.status === 'ready' && session.storage_path) return;
	const building = session.status === 'building' && session.build_started_at && Date.now() - session.build_started_at < BUILD_TIMEOUT_MS;
	if (building) throw new Error('The lesson for this session is still being built. Try again in a minute.');

	const selection = session.selection ?? session.extraction.items.map((_, i) => i);
	// Class sessions aren't split into several lessons: the first MAX_WORDS words make the lesson.
	const lessonSelection = splitSelection(session.extraction.items, selection, MAX_WORDS)[0];
	await updateSession(session.id, { status: 'building', error: null, build_started_at: Date.now() });
	try {
		const { storagePath, stepCount } = await buildTutorLesson(session, lessonSelection);
		await updateSession(session.id, { status: 'ready', storage_path: storagePath, step_count: stepCount });
	} catch (e) {
		await updateSession(session.id, { status: 'failed', error: e instanceof Error ? e.message : 'Build failed' });
		throw e;
	}
}

async function payloadFor(kind: AssignmentKind, session: SessionRow, m: SessionMaterial, note: string) {
	const base = { note, words: m.words.map((w) => w.arabic) };
	switch (kind) {
		case 'lesson':
			await ensureLesson(session);
			return base;
		case 'sentences':
			return { ...base, sentences: await generateSessionSentences(m, 10) };
		case 'game':
			return {
				...base,
				pairs: m.words.map((w) => ({
					arabic: w.arabicTashkeel || w.arabic,
					english: w.english,
					transliteration: w.transliteration
				}))
			};
		case 'speaking': {
			const fromClass = m.sentences.slice(0, SPEAKING_COUNT);
			const extra = fromClass.length < 5 ? await generateSessionSentences(m, SPEAKING_COUNT - fromClass.length) : [];
			return { ...base, sentences: [...fromClass, ...extra] };
		}
		case 'story':
			return { ...base, story: await generateSessionStory(m) };
		case 'chat':
			return { ...base, goal: CHAT_GOAL };
	}
}

/** Creates and generates one piece of practice from a session: `{ sessionId, kind, scope, note }`. */
export const POST: RequestHandler = async ({ request, locals }) => {
	const auth = requireTutor(locals);
	if ('error' in auth) return auth.error;
	const body = await request.json().catch(() => ({}));
	const kind = body.kind;
	if (!isAssignmentKind(kind)) return json({ error: 'Pick a kind of practice.' }, { status: 400 });

	const session = await getSession(String(body.sessionId ?? ''));
	const access = session ? await getClassroomAccess(auth.user.id, session.classroom_student_id) : null;
	if (!session || !access || access.role !== 'tutor' || access.row.status === 'removed') {
		return json({ error: 'Not found' }, { status: 404 });
	}
	if (!session.selection) return json({ error: 'Review the session notes first.' }, { status: 400 });
	if (!(await tutorHasCapacity(auth.user.id))) return json({ error: capMessage() }, { status: 429 });

	const scope = body.scope === 'missed' ? 'missed' : 'all';
	const m = await material(session, scope);
	const needsWords = kind === 'game' ? 3 : kind === 'lesson' ? MIN_WORDS : 1;
	if (m.words.length < needsWords) {
		return json(
			{ error: scope === 'missed' ? 'No words from this session are missed often yet. Try "All words".' : `This needs at least ${needsWords} words.` },
			{ status: 400 }
		);
	}

	try {
		const note = typeof body.note === 'string' ? body.note.trim().slice(0, 500) : '';
		const payload = await payloadFor(kind, session, m, note);
		const id = uuidv4();
		await insertAssignment({
			id,
			classroom_student_id: access.row.id,
			session_id: session.id,
			kind,
			title: `${kindInfo(kind).label}: ${session.title}`,
			payload,
			created_at: Date.now()
		});
		return json({ id });
	} catch (e) {
		console.error('[classroom] assignment failed:', e);
		return json({ error: e instanceof Error ? e.message : 'Making the practice failed. Try again.' }, { status: 500 });
	}
};
