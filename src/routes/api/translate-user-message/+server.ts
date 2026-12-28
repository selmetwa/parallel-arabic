import { fixQafTransliterations } from '$lib/utils/qaf-transliteration';
import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from '$env/dynamic/private';
import { createGeminiClient } from '$lib/server/gemini-client';
import { type Dialect } from '$lib/types/index';
import { parseJsonFromGeminiResponse } from '$lib/utils/gemini-json-parser';
import { createTranslationWithFeedbackAndAlignmentsSchema } from '$lib/utils/gemini-schemas';
import { generateContentWithRetry, GeminiApiError } from '$lib/utils/gemini-api-retry';
import { getDialectSystemInstruction } from "$lib/data/dialect-rules-v2";
import { learnerVariety } from '$lib/server/learner-variety';

const dialectNames: Record<Dialect, string> = {
  'fusha': 'Modern Standard Arabic (Fusha)',
  'levantine': 'Levantine Arabic',
  'darija': 'Moroccan Darija',
  'egyptian-arabic': 'Egyptian Arabic',
  'iraqi': 'Iraqi Arabic',
  'khaleeji': 'Khaleeji Arabic',
  'saudi': 'Saudi Arabic (Hijazi)'
};


export const POST: RequestHandler = async ({ request, locals }) => {
  try {
    const apiKey = env['GEMINI_API_KEY'];
    if (!apiKey) {
      return error(500, { message: 'GEMINI_API_KEY is not configured' });
    }
    
    const ai = createGeminiClient(apiKey);
    const { message, dialect, inputLanguage, variety } = await request.json();

    if (!message || typeof message !== 'string') {
      return error(400, { message: 'Invalid message format' });
    }

    if (!dialect || !dialectNames[dialect as Dialect]) {
      return error(400, { message: 'Invalid dialect' });
    }

    const dialectName = dialectNames[dialect as Dialect];
    const isArabicInput = inputLanguage === 'ar';
    
    // Detect if input contains Arabic characters
    const containsArabic = /[\u0600-\u06FF]/.test(message);
    const actualIsArabic = containsArabic || isArabicInput;

    let systemPrompt: string;
    
    if (actualIsArabic) {
      // User spoke Arabic - provide English translation and transliteration
      systemPrompt = `You are an expert Arabic grammar teacher and translator specializing in ${dialectName}. 

Your task is to provide:
1. The original Arabic text (keep as is, but correct any obvious spelling/grammar errors)
2. English translation
3. Transliteration (phonetic spelling using Latin letters)
4. Grammar feedback - carefully analyze the Arabic text for:
   - Grammar errors (verb conjugations, noun-adjective agreement, case endings, etc.)
   - Spelling mistakes
   - Word order issues
   - Pronunciation concerns
   - Suggestions for more natural or correct expressions
   - If the text is perfect, return an empty string for feedback

IMPORTANT: When providing feedback, always include transliteration (phonetic spelling) alongside Arabic text so learners can understand pronunciation. For example, if correcting a word, show both the Arabic and its transliteration.

Be specific and helpful. If there are errors, explain what's wrong and how to fix it. If the text is correct, return an empty string.

Format your response as JSON with this exact structure:
{
  "arabic": "original Arabic text here (corrected if needed)",
  "english": "English translation here",
  "transliteration": "transliteration here",
  "feedback": "Detailed grammar feedback here, or empty string if no errors",
  "wordAlignments": [
    { "arabic": "first Arabic word", "english": "its literal English meaning", "transliteration": "its transliteration" },
    { "arabic": "second Arabic word", "english": "its literal English meaning", "transliteration": "its transliteration" }
  ],
  "suggestedSentence": {
    "arabic": "A single corrected sentence incorporating ONLY objective grammatical fixes (wrong verb conjugation, wrong pronoun-verb agreement, incorrect word form). Leave this field out entirely if there are no objective errors — do NOT generate a suggestion for stylistic or naturalness improvements alone.",
    "transliteration": "Transliteration of the suggested sentence"
  }
}

IMPORTANT: wordAlignments must have one entry per Arabic word in the arabic field, in the same order they appear. Provide the literal/gloss English meaning for each word (not the full sentence translation).
IMPORTANT: Only include "suggestedSentence" when there is a clear, objective grammar error. If the input is grammatically correct (even if not the most natural phrasing), omit the "suggestedSentence" field entirely.`;
    } else {
      // User spoke English - translate to Arabic and provide transliteration
      systemPrompt = `You are an expert Arabic translator specializing in ${dialectName}. 

Your task is to translate the English text to ${dialectName} and provide:
1. Arabic translation in ${dialectName}
2. The original English text
3. Transliteration of the Arabic translation (phonetic spelling using Latin letters)
4. Grammar feedback - analyze if the English text would translate well to ${dialectName}, or if there are better ways to express it

Format your response as JSON with this exact structure:
{
  "arabic": "Arabic translation in ${dialectName}",
  "english": "original English text here",
  "transliteration": "transliteration of Arabic here",
  "feedback": "Feedback on the translation or suggestions here (empty string if no issues)",
  "wordAlignments": [
    { "arabic": "first Arabic word", "english": "its literal English meaning", "transliteration": "its transliteration" },
    { "arabic": "second Arabic word", "english": "its literal English meaning", "transliteration": "its transliteration" }
  ]
}

IMPORTANT: wordAlignments must have one entry per Arabic word in the arabic field, in the same order they appear. Provide the literal/gloss English meaning for each word (not the full sentence translation).
Do not include a suggestedSentence field for English input — the arabic field already contains the correct translation.`;
    }

    const fullPrompt = `${systemPrompt}\n\nUser message: ${message}`;

    const translationWithFeedbackSchema = createTranslationWithFeedbackAndAlignmentsSchema();
    const response = await generateContentWithRetry(ai, {
      model: "gemini-2.5-flash",
      contents: fullPrompt,
      config: {
        systemInstruction: getDialectSystemInstruction(dialect, learnerVariety(locals, dialect, variety)),
        temperature: 0.3,
        maxOutputTokens: 2048,
        topP: 0.9,
        responseMimeType: 'application/json',
        responseJsonSchema: translationWithFeedbackSchema.jsonSchema
      }
    });

    const responseContent = response.text;

    if (!responseContent) {
      throw new Error('No response from Gemini');
    }

    // Parse the JSON response
    let parsedResponse;
    try {
      parsedResponse = fixQafTransliterations(parseJsonFromGeminiResponse(responseContent, translationWithFeedbackSchema.zodSchema), dialect);
    } catch (parseError) {
      // Fallback: try raw JSON.parse without schema validation to salvage fields
      try {
        const rawParsed = JSON.parse(responseContent) as Record<string, unknown>;
        if (rawParsed && typeof rawParsed === 'object' && typeof rawParsed.arabic === 'string') {
          parsedResponse = rawParsed;
        } else {
          throw new Error('Missing arabic field in parsed response');
        }
      } catch {
        console.error('Translate: failed to parse Gemini response as JSON:', responseContent?.substring(0, 200));
        throw new Error('Failed to parse AI response');
      }
    }

    // Guard: reject if any field still contains raw JSON
    const looksLikeJson = (s: string) => s.trimStart().startsWith('{') || s.trimStart().startsWith('[');
    if (looksLikeJson(parsedResponse.arabic) || looksLikeJson(parsedResponse.english)) {
      console.error('Detected raw JSON in translate response fields, aborting');
      throw new Error('AI response contains unparsed JSON');
    }

    // Validate the response structure
    if (!parsedResponse.arabic || !parsedResponse.english || !parsedResponse.transliteration) {
      console.error('Translate: incomplete response structure:', JSON.stringify(parsedResponse).substring(0, 200));
      throw new Error('Incomplete AI response structure');
    }

    // Note: Nile4 model removed from tutor route to reduce latency
    // Using ChatGPT response directly for faster responses

    return json({
      arabic: parsedResponse.arabic,
      english: parsedResponse.english,
      transliteration: parsedResponse.transliteration,
      feedback: parsedResponse.feedback || '',
      wordAlignments: parsedResponse.wordAlignments || [],
      suggestedSentence: parsedResponse.suggestedSentence || null,
      timestamp: new Date().toISOString()
    });

  } catch (e) {
    console.error('Translate user message error:', e);
    
    // Check if it's a 503 error (model overloaded)
    if (e instanceof GeminiApiError && e.is503) {
      return error(503, { 
        message: 'Our service is experiencing high demand. Please try again in a few moments.' 
      });
    }
    
    return error(500, { 
      message: 'Failed to translate message' 
    });
  }
};

