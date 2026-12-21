/**
 * Lifelines: five phrases a beginner always has to hand. They're taught in
 * chapter 0 and are a row of buttons in every conversation. In a scripted scene
 * the page handles them (replay, slow down, show the English); in a
 * conversation they're sent as the player's line and the character reacts in
 * character.
 */

export type LifelineId = 'dont-understand' | 'slower' | 'again' | 'what-means' | 'english';

export interface Lifeline {
	id: LifelineId;
	arabic: string;
	transliteration: string;
	english: string;
	/** For the character's prompt: how a kind local reacts. */
	reaction: string;
	/** As a woman says it. */
	fem?: { arabic: string; transliteration: string };
}

export const LIFELINES: Lifeline[] = [
	{
		id: 'dont-understand',
		arabic: 'مِش فاهِم',
		transliteration: 'mesh fahem',
		fem: { arabic: 'مِش فاهْمَة', transliteration: 'mesh fahma' },
		english: "I don't understand",
		reaction: 'Say it again more simply, with fewer and easier words, and give the key word in English once in brackets.'
	},
	{
		id: 'slower',
		arabic: 'بالرّاحَة لَو سَمَحْت',
		transliteration: 'bel-ra7a law sama7t',
		english: 'Slower, please',
		reaction: 'Laugh kindly ("حاضر، بالراحة") and say your last line again in short, simple chunks.'
	},
	{
		id: 'again',
		arabic: 'تاني؟',
		transliteration: 'tani?',
		english: 'Again?',
		reaction: 'Repeat your last line, the same words.'
	},
	{
		id: 'what-means',
		arabic: 'يَعْني إيه؟',
		transliteration: 'ya3ni eh?',
		english: 'What does that mean?',
		reaction: 'Explain the hardest word of your last line with a simpler Arabic word or a gesture, and give it in English once in brackets.'
	},
	{
		id: 'english',
		arabic: 'بالإنْجِليزي؟',
		transliteration: 'bel-engleezi?',
		english: 'In English?',
		reaction: 'Say the meaning of your last line in a few English words, then say it again in simple Arabic and encourage them ("يلا!").'
	}
];

export function getLifeline(id: unknown): Lifeline | undefined {
	return LIFELINES.find((l) => l.id === id);
}

/** What a character says back in a scripted scene before helping. Recorded once per character. */
export const SCRIPTED_REACTION = { arabic: 'ماشي، تاني بالرّاحَة.', transliteration: 'mashi, tani bel-ra7a.', english: 'OK, again, slowly.' };
