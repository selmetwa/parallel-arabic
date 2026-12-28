/**
 * The AI Tutor chat limited to one session's material: who may use it, the
 * prompt block that replaces the general learner context, and the transcript
 * the tutor sees.
 */
import { supabase } from '$lib/supabaseClient';
import { getUserHasActiveSubscription } from '$lib/helpers/get-user-has-active-subscription';
import { commonWords } from '$lib/constants/common-words';
import { isSentence, keptItems } from '$lib/classroom/sheet';
import { allowedForms } from '$lib/classroom/chat-check';
import { wordsIn } from '$lib/classroom/metrics';
import { getClassroomAccess } from './access';
import { getSession, type SessionRow } from './store';

/**
 * The session, when this user may chat about it: the student of an active class
 * (while Classroom is on for them), or the owner of a solo Tutor Notes upload who
 * is a subscriber.
 */
export async function sessionForChat(userId: string, sessionId: string, classroomOn: boolean): Promise<SessionRow | null> {
	const session = await getSession(sessionId);
	if (!session) return null;
	if (session.classroom_student_id) {
		if (!classroomOn) return null;
		const access = await getClassroomAccess(userId, session.classroom_student_id);
		return access?.role === 'student' ? session : null;
	}
	return session.user_id === userId && (await getUserHasActiveSubscription(userId)) ? session : null;
}

function material(session: SessionRow) {
	const kept = keptItems(session.extraction.items, session.selection);
	return {
		words: kept.filter((i) => i.kind === 'vocab' && !isSentence(i)),
		concepts: kept.filter((i) => i.kind === 'concept'),
		sentences: kept.filter(isSentence)
	};
}

/** Replaces the learner-context block in the tutor-chat system prompt. */
export function sessionPromptBlock(session: SessionRow): string {
	const m = material(session);
	return `THIS CONVERSATION PRACTISES ONE CLASS ONLY ("${session.title}").
The student's private tutor taught the material below. Use ONLY these words and grammar, plus very common function words (pronouns, prepositions, question words, basic verbs like "be", "have", "go", "want").

Words from the class:
${m.words.map((w) => `- ${w.arabic} (${w.transliteration}) — ${w.english}`).join('\n')}
${
	m.concepts.length
		? `\nGrammar from the class (steer the conversation so the student has to use these):\n${m.concepts.map((c) => `- ${c.english}: ${c.explanation}`).join('\n')}`
		: ''
}
${m.sentences.length ? `\nSentences from the class, for style and topics:\n${m.sentences.map((s) => `- ${s.arabic} — ${s.english}`).join('\n')}` : ''}

Rules for this conversation:
- Ask questions that make the student use the class's words and grammar.
- If the student uses a word that isn't in the class, understand it, but answer with the class's words.
- Gently correct mistakes on the class's words and grammar.
- Never introduce new vocabulary.`;
}

/** Word forms a reply may use, for the off-vocabulary check. */
export function sessionAllowedForms(session: SessionRow): Set<string> {
	const m = material(session);
	return allowedForms(
		[...m.words, ...m.sentences, ...m.concepts].map((i) => i.arabic),
		commonWords.map((w) => w.word)
	);
}

/** An open chat about this session from the last 30 minutes, or a new one. */
export async function getOrCreateSessionConversation(userId: string, dialect: string, sessionId: string): Promise<string> {
	const since = Date.now() - 30 * 60 * 1000;
	const { data: existing } = await supabase
		.from('tutor_conversation')
		.select('id')
		.eq('user_id', userId)
		.eq('session_id', sessionId)
		.is('ended_at', null)
		.gte('created_at', since)
		.order('created_at', { ascending: false })
		.limit(1)
		.maybeSingle();
	if (existing) return existing.id as string;

	const id = crypto.randomUUID();
	const { error } = await supabase.from('tutor_conversation').insert({
		id,
		user_id: userId,
		dialect,
		session_id: sessionId,
		created_at: Date.now(),
		ended_at: null,
		summary: null,
		topics_discussed: null,
		new_vocabulary: null
	});
	if (error) throw error;
	return id;
}

export interface ChatLine {
	role: 'user' | 'tutor';
	arabic: string | null;
	english: string | null;
	at: number;
}

/** The student's chats about a session since `since`, for the tutor, with the class words they used. */
export async function getSessionChat(studentId: string, sessionId: string, since: number) {
	const { data: convs } = await supabase
		.from('tutor_conversation')
		.select('id')
		.eq('user_id', studentId)
		.eq('session_id', sessionId)
		.gte('created_at', since - 60 * 60 * 1000);
	const ids = (convs ?? []).map((c) => c.id as string);
	if (!ids.length) return { lines: [] as ChatLine[], studentMessages: 0, wordsUsed: [] as string[] };

	const { data: msgs } = await supabase
		.from('tutor_message')
		.select('role, arabic, english, created_at')
		.in('conversation_id', ids)
		.gte('created_at', since)
		.order('created_at', { ascending: true })
		.limit(400);
	const lines: ChatLine[] = (msgs ?? []).map((m) => ({
		role: m.role === 'user' ? 'user' : 'tutor',
		arabic: m.arabic,
		english: m.english,
		at: m.created_at
	}));

	const session = await getSession(sessionId);
	const vocab = session ? material(session).words.map((w) => w.arabic) : [];
	const said = lines.filter((l) => l.role === 'user').map((l) => l.arabic ?? '').join(' ');
	return {
		lines,
		studentMessages: lines.filter((l) => l.role === 'user').length,
		wordsUsed: wordsIn(said, vocab)
	};
}
