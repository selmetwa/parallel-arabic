/** The five kinds of practice a tutor can assign, plus the session chat. */
export const ASSIGNMENT_KINDS = [
	{ kind: 'lesson', label: 'Lesson', icon: '📘', blurb: 'A step-by-step lesson: meet each word, then read, build and write sentences with it.' },
	{ kind: 'sentences', label: 'Sentence practice', icon: '✍️', blurb: 'Build and type sentences that use the words and grammar from class.' },
	{ kind: 'game', label: 'Word game', icon: '🎮', blurb: 'A quick matching game with the words from class.' },
	{ kind: 'speaking', label: 'Speaking', icon: '🎙️', blurb: 'Say sentences from class out loud. Each one is checked against what they meant to say.' },
	{ kind: 'story', label: 'Story', icon: '📖', blurb: 'A short story using the words from class, with comprehension questions.' },
	{ kind: 'chat', label: 'Chat', icon: '💬', blurb: 'A conversation with the AI Tutor that only uses this class’s words and grammar.' }
] as const;

export type AssignmentKindId = (typeof ASSIGNMENT_KINDS)[number]['kind'];

export const kindInfo = (kind: string) => ASSIGNMENT_KINDS.find((k) => k.kind === kind) ?? ASSIGNMENT_KINDS[0];

export const isAssignmentKind = (v: unknown): v is AssignmentKindId => ASSIGNMENT_KINDS.some((k) => k.kind === v);
