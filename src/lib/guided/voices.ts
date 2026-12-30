/** The English-speaking tutor (Google Cloud Text-to-Speech). */
export const TUTOR_VOICE = 'en-US-Chirp3-HD-Aoede';

/**
 * The voice that models the Arabic, by ElevenLabs id. Dialects not listed use
 * their Nur voice.
 */
export const NATIVE_VOICE_ID: Record<string, string> = {
	'egyptian-arabic': 'ihycSANIrpHfhWoaq1g3', // Ahmad
	levantine: 'Wim44P0dU9HtjyzNnFsv' // Ghaida
};

/**
 * Dialects whose slow clips are the normal take slowed down: their voice adds
 * sounds when asked to speak slowly ("khamsihe" for khamse).
 */
export const STRETCH_SLOW = new Set(['levantine']);

/** The scene partner, by ElevenLabs name or id: a different voice from the one that models the Arabic. */
export const PARTNER_VOICE: Record<string, Record<'f' | 'm', string>> = {
	'egyptian-arabic': { f: 'Hoda', m: 'Haytham - Conversation' },
	// Nabila and Amjad, both Syrian, from the ElevenLabs library.
	levantine: { f: 'QvXRyTVruDk3WJIi0g4b', m: '7r8CE8j59WtfYqbFVyQt' }
};
