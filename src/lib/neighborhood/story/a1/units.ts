/**
 * Who you practise each A1 unit with, and where they are. The build script
 * (scripts/build-neighborhood-story.ts) turns each unit's lesson and speaking
 * material into beats with this person (docs/plans/2026-12-19-neighborhood-lessons.md).
 */
import type { CharacterId } from '../../cast';
import type { WalkPlace } from '../types';

export interface UnitCast {
	characterId: CharacterId;
	/** Where you walk up to them; 'phone' means they call you, and the beat opens by itself. */
	place: WalkPlace | 'phone';
	/** Tracker lines for the three walked-to beats. */
	briefs: { exchanges: string; conversation: string; reading: string };
	/** Names in the unit's text to change to match the cast: [from, to] in Arabic, then English. */
	renames?: [string, string][];
}

export const UNIT_CAST: Record<string, UnitCast> = {
	'eg-a1-u02': {
		characterId: 'mona',
		place: 'street',
		briefs: {
			exchanges: 'Say hello to Mona from your building',
			conversation: 'Mona wants to get to know you',
			reading: 'Mona left a note on your door'
		}
	},
	'eg-a1-u03': {
		characterId: 'mona',
		place: 'street',
		briefs: {
			exchanges: 'Mona is asking about the people on your street',
			conversation: 'Mona introduces her friends',
			reading: 'Mona shows you a page from her book'
		}
	},
	'eg-a1-u04': {
		characterId: 'hoda',
		place: 'street',
		briefs: {
			exchanges: 'Tant Hoda points at things: this, that',
			conversation: 'Tant Hoda shows you round her flat',
			reading: 'Tant Hoda has a note about the building'
		}
	},
	'eg-a1-u05': {
		characterId: 'hamada',
		place: 'airport',
		briefs: {
			exchanges: 'Hamada calls you over to his juice cart',
			conversation: 'Buy a juice from Hamada',
			reading: "Read Hamada's price board"
		}
	},
	'eg-a1-u06': {
		characterId: 'reda',
		place: 'airport',
		briefs: {
			exchanges: 'Am Reda is chatting by his taxi',
			conversation: 'Am Reda wants to know all about you',
			reading: "Am Reda's fare card"
		}
	},
	'eg-a1-u07': {
		characterId: 'salma',
		place: 'street',
		briefs: {
			exchanges: 'Salma asks about your family',
			conversation: 'Salma talks about her family',
			reading: 'Salma shows you a family photo album'
		}
	},
	'eg-a1-u08': {
		characterId: 'nadia',
		place: 'street',
		briefs: {
			exchanges: "Nadia's clothes shop: colours",
			conversation: 'Shop for clothes with Nadia',
			reading: "Read the shop's sign with Nadia"
		}
	},
	'eg-a1-u09': {
		characterId: 'tamer',
		place: 'street',
		briefs: {
			exchanges: 'Tamer from across the street wants to meet up',
			conversation: "Find a day that suits you and Tamer",
			reading: "Look at Tamer's week planner"
		},
		renames: [
			['يوسف', 'تامر'],
			['Youssef', 'Tamer']
		]
	},
	'eg-a1-u10': {
		characterId: 'nour',
		place: 'street',
		briefs: {
			exchanges: 'Nour has questions: who, where, when',
			conversation: 'Nour is looking for you',
			reading: 'Nour sends you a message'
		}
	},
	'eg-a1-u11': {
		characterId: 'amira',
		place: 'street',
		briefs: {
			exchanges: 'Amira stops you with questions',
			conversation: 'Amira has invitations for the week',
			reading: 'Amira hands you an invitation'
		}
	},
	'eg-a1-u12': {
		characterId: 'adel',
		place: 'street',
		briefs: {
			exchanges: 'Ustaz Adel the landlord wants a word',
			conversation: 'Ustaz Adel tells you about the flat',
			reading: "Read Ustaz Adel's notice about the flat"
		}
	},
	'eg-a1-u13': {
		characterId: 'hoda',
		place: 'street',
		briefs: {
			exchanges: "Tant Hoda can't find her keys",
			conversation: 'Ask Tant Hoda the way',
			reading: 'Tant Hoda draws you a little map'
		}
	},
	'eg-a1-u14': {
		characterId: 'mariam',
		place: 'street',
		briefs: {
			exchanges: 'Mariam, a classmate, is outside the school',
			conversation: 'Mariam tells you about the class',
			reading: "Read the school's timetable with Mariam"
		}
	},
	'eg-a1-u15': {
		characterId: 'hassan',
		place: 'street',
		briefs: {
			exchanges: 'Om Hassan asks what you want',
			conversation: "Order at Om Hassan's cart",
			reading: "Read Om Hassan's menu"
		}
	},
	'eg-a1-u16': {
		characterId: 'hoda',
		place: 'street',
		briefs: {
			exchanges: 'Tant Hoda talks about the neighbors',
			conversation: 'Chat with Tant Hoda about the street',
			reading: 'Tant Hoda shows you a letter'
		}
	},
	'eg-a1-u17': {
		characterId: 'passerby',
		place: 'street',
		briefs: {
			exchanges: 'Karim asks what time it is',
			conversation: 'Fix a time for dinner with Karim',
			reading: "Read the cinema's times with Karim"
		}
	},
	'eg-a1-u18': {
		characterId: 'dina',
		place: 'street',
		briefs: {
			exchanges: 'Dina wants to know about your days',
			conversation: 'Tell Dina about your routine',
			reading: "Read Dina's diary page"
		}
	},
	'eg-a1-u19': {
		characterId: 'dina',
		place: 'street',
		briefs: {
			exchanges: 'Dina asks about your weekend',
			conversation: 'Tell Dina where you went',
			reading: 'Dina shows you her weekend photos'
		}
	},
	'eg-a1-u20': {
		characterId: 'salma',
		place: 'phone',
		briefs: {
			exchanges: "Your phone rings: it's Salma",
			conversation: 'Salma calls back to describe Youssef',
			reading: 'A message from Salma about Youssef'
		}
	}
};
