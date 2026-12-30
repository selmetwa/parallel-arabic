export type Command = 'repeat' | 'slower' | 'skip' | 'meaning' | 'help';

/**
 * Things a learner can say instead of answering. The Arabic recognizer writes
 * English words in Latin letters, so these never clash with an Arabic answer.
 * Whole utterances only: "I'd skip lunch" is an answer, "skip this one" is not.
 */
const COMMANDS: [Command, RegExp][] = [
	['repeat', /^((can|could) you )?(please )?(repeat|say)( (that|it))?( again)?( please)?$|^(one more time|again|what|sorry|pardon)( please)?$/],
	['slower', /^((can|could) you )?(please )?(say (that|it) )?(slower|slowly|slow down|more slowly)( please)?$/],
	['skip', /^(please )?(skip|next|move on)( (this|that|it|one|this one|that one))?( please)?$/],
	['meaning', /^what (does|did) (that|it|this) mean$|^what is that$/],
	['help', /^(help|hint|give me a hint|help me|i (don't|dont|do not) (know|remember)|i forgot|no idea)( please)?$/]
];

export function parseCommand(heard: string): Command | null {
	const text = heard
		.toLowerCase()
		.replace(/[’]/g, "'")
		.replace(/[.,!?؟،]/g, '')
		.replace(/\s+/g, ' ')
		.trim();
	return COMMANDS.find(([, re]) => re.test(text))?.[0] ?? null;
}
