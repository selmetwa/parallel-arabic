/** The tutor's level rules, shared by the tutor chat and the neighborhood characters. */

export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

// Normalize whatever the profile stores ("A1", "beginner", "Upper Int.", …) to a
// CEFR level so we can calibrate response length/complexity to the learner.
export function normalizeCefrLevel(input?: string | null): CefrLevel {
  const s = (input || '').toUpperCase();
  const m = s.match(/[ABC][12]/);
  if (m) return m[0] as CefrLevel;
  if (s.includes('BEGIN')) return 'A1';
  if (s.includes('ELEMENT')) return 'A2';
  if (s.includes('UPPER')) return 'B2';
  if (s.includes('INTER')) return 'B1';
  if (s.includes('ADVAN')) return 'C1';
  if (s.includes('PROFIC') || s.includes('FLUENT') || s.includes('MASTER')) return 'C2';
  return 'A1';
}

// Per-level response calibration. This is the single most important control on
// tutor output: responses must match the learner's level — short/simple for A1,
// progressively longer/richer toward C2.
export const LEVEL_GUIDANCE: Record<CefrLevel, string> = {
  A1: 'Reply with at most TWO very short sentences (about 4–8 words each): a short reaction, then ONE very easy question the student can answer in 1–3 words (yes/no, this-or-that, or "and you?"). Use only the most common, basic everyday words and simple present tense. No idioms, no subordinate clauses. Be as simple as possible.',
  A2: 'Reply with 1–2 short, simple sentences, and end with ONE simple question the student can answer in a short sentence. Use common everyday vocabulary and basic past/present tense. Keep grammar simple and avoid idioms.',
  B1: 'Reply with 2–3 sentences. You may introduce some new vocabulary when context makes it clear. Use common connectors and a mix of tenses.',
  B2: 'Reply with 3–4 sentences. Use richer, more varied vocabulary, a range of tenses, and the occasional idiom. You can touch on more abstract topics.',
  C1: 'Reply with 4–5 sentences of natural, near-native speech. Use nuanced vocabulary, idioms, and cultural references freely.',
  C2: 'Reply naturally as you would with a fluent native speaker — full complexity, nuance, idioms and sophisticated vocabulary, at whatever length fits the conversation.'
};
