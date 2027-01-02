/** The English-speaking tutor (Google Cloud Text-to-Speech). */
export const TUTOR_VOICE = 'en-US-Chirp3-HD-Aoede';

/**
 * The voice that models the Arabic, by ElevenLabs id. Dialects not listed use
 * their Nur voice.
 */
export const NATIVE_VOICE_ID: Record<string, string> = {
	'egyptian-arabic': 'ihycSANIrpHfhWoaq1g3', // Ahmad
	levantine: 'Wim44P0dU9HtjyzNnFsv', // Ghaida
	fusha: 'XTa3iQyMA6f1qrI4F6kZ', // Sara
	darija: 'A9ATTqUUQ6GHu0coCz8t', // Hamid
	iraqi: 'mvheSqGjRoX5vNxBnjge', // Zahraa
	khaleeji: 'w0uhBAmNIG5kUDeaFEsA', // Maryam
	saudi: 'JIAxGmc1VaVSBIoJ66Ck' // Sara
};

/**
 * Dialects whose slow clips are the normal take slowed down: their voice adds
 * sounds when asked to speak slowly ("khamsihe" for khamse).
 */
export const STRETCH_SLOW = new Set(['levantine', 'fusha', 'darija', 'iraqi', 'khaleeji', 'saudi']);

/** The scene partner, by ElevenLabs name or id: a different voice from the one that models the Arabic. */
export const PARTNER_VOICE: Record<string, Record<'f' | 'm', string>> = {
	'egyptian-arabic': { f: 'Hoda', m: 'Haytham - Conversation' },
	// Nabila and Amjad, both Syrian, from the ElevenLabs library.
	levantine: { f: 'QvXRyTVruDk3WJIi0g4b', m: '7r8CE8j59WtfYqbFVyQt' },
	// Leen and Hazem, both Modern Standard, from the ElevenLabs library.
	fusha: { f: 'AHbaqQt1RVWdzjGu18Q4', m: 'dRiIeMFZ75ih5ms4vu3j' },
	// Ghizlane and Imrane, both Moroccan, from the ElevenLabs library.
	darija: { f: 'OfGMGmhShO8iL9jCkXy8', m: 'YcyZ6hNKYBJ21Iuu7q9Z' },
	// Sufyan. Every Iraqi partner is a man: the one woman's voice chosen, Zahraa's, models the Arabic.
	iraqi: { f: 'mvheSqGjRoX5vNxBnjge', m: '9FHjCdVXgA4tYxIYHTcZ' },
	// Dana and Sultan (Emirati), from the ElevenLabs library.
	khaleeji: { f: 'pOXs6KAN1CzLNjepoMnn', m: 'rUaPbzcZIu8df8iNL9WZ' },
	// Jeddawi. Every Saudi partner is a man: Sara models the Arabic.
	saudi: { f: 'JIAxGmc1VaVSBIoJ66Ck', m: 'yXEnnEln9armDCyhkXcA' }
};
