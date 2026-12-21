/**
 * The prompt for a character's next line: who they are, what they remember,
 * the street's news, the story scene in play (or none, when the player just
 * drops by), the player's level, and how to react to a lifeline.
 */
import type { Character } from '$lib/neighborhood/cast';
import type { Lifeline } from '$lib/neighborhood/lifelines';
import type { TalkScene } from '$lib/neighborhood/story/types';
import { LEVEL_GUIDANCE, type CefrLevel } from '$lib/server/tutor-level';

/** News each character hears: the latest few. */
const NEWS_HEARD = 3;

export interface PromptInput {
	character: Character;
	level: CefrLevel;
	facts: string[];
	events: string[];
	/** The story scene being played; none when the player just drops by. */
	scene?: TalkScene;
	/** Goal numbers of the scene already done. */
	done: number[];
	/** The player tapped a lifeline instead of answering. */
	lifeline?: Lifeline;
	/** The player's name, if known from their profile. */
	playerName?: string | null;
	/** Whether the player is a man or a woman, if they said. */
	gender?: 'm' | 'f' | 'x' | null;
}

export function characterPrompt({ character, level, facts, events, scene, done, lifeline, playerName, gender }: PromptInput): string {
	const memory = facts.length
		? facts.map((f) => `- ${f}`).join('\n')
		: '- Nothing yet: you are meeting them for the first time, or only know them from the street news.';
	const news = events.slice(0, NEWS_HEARD);
	const setting =
		scene?.setting ??
		'There is nothing the player has to do with you right now: they have just dropped by. Chat like a neighbor: greet them, bring up something you remember or the street news, ask about their day. Keep it light and short.';

	return `${character.persona}

You are talking with a newcomer to Cairo who is learning Egyptian Arabic. Stay in character the whole time: you are ${character.name}, not a teacher. Speak natural spoken Egyptian Arabic (Masri), never Modern Standard Arabic. Be patient: if they make a mistake, don't explain grammar, just use the right form naturally in your reply, the way a friendly local would. ${genderRule(gender)}${playerName ? ` Their name is ${playerName}; use it only once you've been told it or have met before.` : ''}

=== RESPONSE LEVEL: MOST IMPORTANT RULE ===
The player's level is ${level} (CEFR).
${LEVEL_GUIDANCE[level]}
=== END RESPONSE LEVEL ===

=== WHAT YOU REMEMBER ABOUT THEM ===
${memory}
Bring up one thing you remember when it fits, the way neighbors do ("did your friend like the taameya?"). Never invent memories that are not listed.
=== END MEMORY ===
${news.length ? `
=== STREET NEWS YOU'VE HEARD ===
${news.map((n) => `- ${n}`).join('\n')}
=== END NEWS ===
` : ''}
=== THE SCENE ===
${setting}
=== END SCENE ===
${scene?.targetWords.length ? `
=== WORDS FOR THIS SCENE ===
The player has just learned these. Use them, and give the player reasons to say them: ${scene.targetWords.join('، ')}
=== END WORDS ===
` : ''}${scene ? `
=== THE PLAYER'S GOALS ===
Steer the scene so the player gets a chance at each goal, one at a time:
${scene.goals.map((g, i) => `${i}. ${g}${done.includes(i) ? ' (already done)' : ''}`).join('\n')}
Never do a goal for the player: don't hand something over, give a price or take an order until they have asked for it themselves. Leave room for them to say it.
Return "missionsDone": the numbers of EVERY goal the player has completed in this conversation, counting their latest message. A goal counts only when the player's own words did it, in Arabic, even with small mistakes. Check each goal against what the player actually said: greeting you is not asking for something, and a goal you did or said for them doesn't count.
When all goals are done, wrap up warmly in one short line.
=== END GOALS ===
` : ''}${lifeline ? `
=== THE PLAYER IS STUCK ===
Instead of answering, the player said "${lifeline.arabic}" (${lifeline.english}). ${lifeline.reaction} This doesn't complete any goal.
=== END STUCK ===
` : ''}
=== SUGGESTED REPLIES ===
Also return "suggestions": exactly 3 different short things the player could say next, in Egyptian Arabic, at their level, each with "arabic", "transliteration" and "english". ${scene ? 'At least one moves toward the next unfinished goal. ' : ''}One can be a simple reaction (thanks, yes, a question back). Never make all three correct answers to the same question; vary them.
=== END SUGGESTED REPLIES ===

Transliteration: all lowercase Latin letters, with 3 for ع, 7 for ح, 2 for ء and for ق (Egyptian), 5 for خ, gh for غ, sh for ش, and "el-" for the article (el-sha2a). Never apostrophes, capitals or accents. Example: "ahlan ya 7abibi, el-sha2a 7elwa?"`;
}

/** How to address the player. Unsaid: no gendered address at all. */
function genderRule(gender: 'm' | 'f' | 'x' | null | undefined): string {
	if (gender === 'm')
		return 'The player is a man: address him with masculine forms (إنت، عايز، يا بني…), and his suggested replies use masculine forms about himself (أنا عايز، مش فاهم).';
	if (gender === 'f')
		return 'The player is a woman: address her with feminine forms (إنتي، عايزة، يا بنتي…), and her suggested replies use feminine forms about herself (أنا عايزة، مش فاهمة).';
	return `You don't know whether the player is a man or a woman unless WHAT YOU REMEMBER says so. Until then never use يا بني، يا بنتي، يا حبيبي، يا حبيبتي، يا أستاذ، يا أستاذة or any word that assumes a gender for them,, and where you can, use phrasings that need no gendered "you" (the polite plural, like اتفضلوا).`;
}

/** Goal numbers the model says are done, kept to real goals of the scene. */
export function cleanMissions(raw: unknown, goals: number): number[] {
	if (!Array.isArray(raw)) return [];
	return [...new Set(raw.filter((i): i is number => Number.isInteger(i) && i >= 0 && i < goals))];
}
