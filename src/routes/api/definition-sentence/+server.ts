import { fixQafTransliterations } from '$lib/utils/qaf-transliteration';
import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from '$env/dynamic/private';
import { createGeminiClient } from '$lib/server/gemini-client';
import { generateContentWithRetry } from '$lib/utils/gemini-api-retry';
import { createWordDefinitionSchema } from '$lib/utils/gemini-schemas';
import { getDialectSystemInstruction } from "$lib/data/dialect-rules-v2";
import { learnerVariety } from '$lib/server/learner-variety';

const dialectNames: Record<string, string> = {
  fusha: 'Modern Standard Arabic',
  levantine: 'Levantine Arabic',
  darija: 'Moroccan Darija',
  'egyptian-arabic': 'Egyptian Arabic',
  iraqi: 'Iraqi Arabic',
  khaleeji: 'Khaleeji Arabic',
  saudi: 'Saudi Arabic (Hijazi)'
};

type DefinitionRoot = {
  letters: string;
  coreMeaning: string;
  transliteration?: string;
};

function normalizeRoot(root: unknown, allowRoot: boolean): DefinitionRoot | null {
  if (!allowRoot || root == null || typeof root !== 'object') {
    return null;
  }

  const value = root as Record<string, unknown>;
  const rawLetters = typeof value.letters === 'string' ? value.letters.trim() : '';
  const coreMeaning = typeof value.coreMeaning === 'string' ? value.coreMeaning.trim() : '';
  const transliteration = typeof value.transliteration === 'string' ? value.transliteration.trim() : '';
  const rootLetters = rawLetters.match(/[\u0600-\u06FF]/g) ?? [];
  const letters = rawLetters.includes(' ') ? rawLetters : rootLetters.join(' ');
  const rootLetterCount = rootLetters.length;

  if (!letters || !coreMeaning || rootLetterCount < 3 || rootLetterCount > 4) {
    return null;
  }

  return {
    letters,
    coreMeaning,
    ...(transliteration && { transliteration })
  };
}

export const POST: RequestHandler = async ({ request, locals }) => {
  const apiKey = env['GEMINI_API_KEY'];
  if (!apiKey) {
    console.error('GEMINI_API_KEY is not configured');
    return error(500, { message: 'GEMINI_API_KEY is not configured' });
  }

  const ai = createGeminiClient(apiKey);

  let data;
  try {
    data = await request.json();
  } catch (parseError) {
    console.error('Failed to parse request body:', parseError);
    return error(400, { message: 'Invalid request body' });
  }

  // Build the question from either format
  let question: string;
  let isSingleWordDefinition = data.isSingleWordDefinition === true;

  if (data.question) {
    // Format 1: { question: string }
    question = data.question;
  } else if (data.word && data.sentence) {
    // Format 2: { word, type, sentence: { arabic, english, transliteration }, dialect }
    const dialectName = dialectNames[data.dialect] || data.dialect || 'Arabic';
    const wordType = data.type || 'arabic';
    isSingleWordDefinition = data.isSingleWordDefinition === true;

    if (wordType === 'english') {
      question = `What is the word for "${data.word}" in ${dialectName}? Considering the following sentences:
		Arabic: "${data.sentence.arabic}"
		English: "${data.sentence.english}"
		Transliteration: "${data.sentence.transliteration}"

		Please provide the Arabic word/phrase and its definition based on the context.`;
    } else {
      question = `What does ${data.word} mean in ${dialectName}? Considering the following sentences:
		Arabic: "${data.sentence.arabic}"
		English: "${data.sentence.english}"
		Transliteration: "${data.sentence.transliteration}"

		Please provide a definition based on the context.`;
    }
  } else {
    return error(400, { message: 'Either question or word+sentence is required' });
  }

  try {
    const { jsonSchema } = createWordDefinitionSchema();

    const enhancedQuestion = `You are an expert Arabic language teacher specializing in dialectal Arabic.

${question}

Provide a structured definition with:
- arabic: The exact Arabic word/phrase being defined
- transliteration: Latin character transliteration
- definition: Clear, concise English definition
- root: ${isSingleWordDefinition
  ? `Only provide root data if the word genuinely derives from a trilateral (3-letter) or quadriliteral (4-letter) Arabic root. Many common Arabic words do NOT have roots — use null for all of the following:
  - Particles and conjunctions: لو، إن، هل، لأن، عشان، بس، خلاص، يعني، مش، ما، لا، اللي، إللي
  - Prepositions: في، على، من، إلى، عن، مع، قبل، بعد، فوق، تحت، جنب
  - Pronouns: أنا، إنت، هو، هي، إحنا، انتوا، هم، ده، دي، دول
  - Foreign loanwords: any word borrowed from English, French, Turkish, etc. (e.g. تلفزيون، كمبيوتر، موبايل، أوتوبيس، سيارة، بيرة)
  - Numbers and quantifiers
  When the word IS a genuine rooted Arabic word (most verbs, verbal nouns, many adjectives and nouns), provide the root letters formatted with spaces e.g. "ك ت ب", and a short coreMeaning. If you are not confident the root is correct, use null.`
  : `Use null. Do not provide root data for phrases, sentences, or multi-word selections.`}
- breakdown: For multi-word phrases only, provide word-by-word breakdown with:
  - arabic: The Arabic word
  - englishLabel: Short English label (1-3 words)
  - transliteration: Transliteration
  - meaning: English meaning
  Use an empty array [] for single words.
- contextualMeaning: How this word/phrase is used in the given sentence context

MAKE SURE THAT THE RESPONSE IS JSON FORMAT USING THE FOLOWING STRUCTURE

	const schema = z.object({
		arabic: z.string().describe('The Arabic word or phrase being defined'),
		transliteration: z.string().describe('Latin character transliteration of the Arabic'),
		definition: z.string().describe('Clear English definition of the word/phrase'),
		root: z.object({
			letters: z.string().describe('Arabic root letters formatted with spaces, e.g. ك ت ب'),
			coreMeaning: z.string().describe('Short English explanation of the root meaning'),
			transliteration: z.string().optional().describe('Optional transliteration of the root letters'),
		}).nullable().describe('Root information only for genuine rooted Arabic words. Null for particles, prepositions, pronouns, loanwords, or any word without a clear trilateral/quadriliteral root.'),
		breakdown: z.array(z.object({
			arabic: z.string().describe('The Arabic word'),
			englishLabel: z.string().describe('Short English label for this word (1-3 words)'),
			transliteration: z.string().describe('Transliteration of this word'),
			meaning: z.string().describe('English meaning of this word'),
			context: z.string().optional().describe('Optional usage context')
		})).describe('Word-by-word breakdown for multi-word phrases. Empty array for single words.'),
		contextualMeaning: z.string().describe('How this word/phrase is used in the specific sentence context')
	});
`;

    const response = await generateContentWithRetry(ai, {
      model: "gemini-2.5-flash",
      contents: enhancedQuestion,
      config: {
        ...(typeof data.dialect === 'string' && { systemInstruction: getDialectSystemInstruction(data.dialect, learnerVariety(locals, data.dialect, data.variety)) }),
        responseMimeType: 'application/json',
        responseJsonSchema: jsonSchema
      }
    });

    // Get the text content from the response
    let responseText = response.text;
    if (!responseText) {
      console.error('Empty response from Gemini API');
      return error(500, { message: 'No content was returned. Please try again.' });
    }

    // Strip markdown code blocks if present
    if (responseText.includes('```')) {
      responseText = responseText
        .replace(/```json\s*/gi, '')
        .replace(/```\s*/g, '')
        .trim();
    }

    // Extract just the JSON object if there's extra text before/after
    const jsonStartIndex = responseText.indexOf('{');
    if (jsonStartIndex !== -1) {
      let braceCount = 0;
      let jsonEndIndex = jsonStartIndex;

      for (let i = jsonStartIndex; i < responseText.length; i++) {
        if (responseText[i] === '{') braceCount++;
        if (responseText[i] === '}') braceCount--;
        if (braceCount === 0) {
          jsonEndIndex = i + 1;
          break;
        }
      }

      responseText = responseText.substring(jsonStartIndex, jsonEndIndex);
    }

    let normalizedObject: {
      arabic: string;
      transliteration: string;
      definition: string;
      root: DefinitionRoot | null;
      breakdown: Array<{ arabic: string; englishLabel?: string; word?: string; transliteration: string; meaning: string }>;
      contextualMeaning?: string;
    };

    try {
      const parsed = fixQafTransliterations(JSON.parse(responseText), typeof data.dialect === 'string' ? data.dialect : null);
      normalizedObject = {
        arabic: typeof parsed.arabic === 'string' ? parsed.arabic : '',
        transliteration: typeof parsed.transliteration === 'string' ? parsed.transliteration : '',
        definition: typeof parsed.definition === 'string' ? parsed.definition : '',
          root: normalizeRoot(parsed.root, isSingleWordDefinition),
        breakdown: Array.isArray(parsed.breakdown) ? parsed.breakdown : [],
        ...(parsed.contextualMeaning != null && parsed.contextualMeaning !== '' && { contextualMeaning: String(parsed.contextualMeaning) })
      };
    } catch {
      // Fallback: parse markdown-style list (e.g. *   **arabic:** مطعم)
      const knownKeys = ['arabic', 'transliteration', 'definition', 'breakdown', 'contextualmeaning'];
      const bulletRegex = /^[*-]\s*\*\*(\w+)\*\*:\s*(.*)/;
      const lines = responseText.split(/\r?\n/);
      const result: Record<string, string> = {};
      let currentKey: string | null = null;

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const match = line.match(bulletRegex);
        if (match) {
          const key = match[1].toLowerCase().replace(/\s+/g, '');
          const value = match[2].trim();
          if (knownKeys.includes(key)) {
            currentKey = key === 'contextualmeaning' ? 'contextualMeaning' : key;
            result[currentKey] = value;
          }
        } else if (currentKey === 'contextualMeaning' && result.contextualMeaning != null) {
          result.contextualMeaning += (result.contextualMeaning ? '\n' : '') + line;
        }
      }

      let breakdown: Array<{ arabic: string; englishLabel?: string; word?: string; transliteration: string; meaning: string }> = [];
      const rawBreakdown = result.breakdown?.trim() ?? '';
      if (rawBreakdown === '[]' || rawBreakdown === '') {
        breakdown = [];
      } else if (rawBreakdown.startsWith('[')) {
        try {
          const parsedBreakdown = JSON.parse(rawBreakdown);
          breakdown = Array.isArray(parsedBreakdown) ? parsedBreakdown : [];
        } catch {
          breakdown = [];
        }
      }

      normalizedObject = {
        arabic: result.arabic ?? '',
        transliteration: result.transliteration ?? '',
        definition: result.definition ?? '',
        root: null,
        breakdown,
        ...(result.contextualMeaning != null && result.contextualMeaning !== '' && { contextualMeaning: result.contextualMeaning })
      };
    }

    const contentString = JSON.stringify(normalizedObject);

    return json({
      message: {
        content: contentString,
        message: {
          content: contentString
        }
      }
    });

  } catch (e) {
    console.error('Definition API error:', e);
    const errorMessage = e instanceof Error ? e.message : 'Something went wrong';
    return error(500, { message: errorMessage });
  }
}
