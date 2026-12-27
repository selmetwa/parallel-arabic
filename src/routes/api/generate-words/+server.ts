import { fixQafTransliterations } from '$lib/utils/qaf-transliteration';
import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from '$env/dynamic/private';
import { createGeminiClient } from '$lib/server/gemini-client';
import { commonWords } from '$lib/constants/common-words';
import { normalizeArabicText } from '$lib/utils/arabic-normalization';
import { parseJsonFromGeminiResponse } from '$lib/utils/gemini-json-parser';
import { createWordsSchema } from '$lib/utils/gemini-schemas';
import { generateContentWithRetry, GeminiApiError } from '$lib/utils/gemini-api-retry';
import { supabase } from '$lib/supabaseClient';
import { getDialectSystemInstruction } from "$lib/data/dialect-rules-v2";
import { learnerVariety } from '$lib/server/learner-variety';

// Function to clean unwanted characters from text
function cleanText(text: string, type: 'arabic' | 'english' | 'transliteration'): string {
  if (!text) return text;
  
  let cleaned = text;
  
  // Remove common unwanted characters for all types
  cleaned = cleaned.replace(/[''`""]/g, ''); // Remove various quote marks and apostrophes
  cleaned = cleaned.replace(/[‚„]/g, ''); // Remove additional quote variants
  cleaned = cleaned.replace(/[–—]/g, '-'); // Replace em/en dashes with regular dash
  cleaned = cleaned.replace(/…/g, '...'); // Replace ellipsis with three dots
  
  if (type === 'arabic') {
    // Use the new normalization logic for Arabic text
    cleaned = normalizeArabicText(cleaned);
  } else if (type === 'english') {
    // For English, remove non-standard characters but keep basic punctuation
    cleaned = cleaned.replace(/[^\w\s.,!?-]/g, '');
  } else if (type === 'transliteration') {
    // For transliteration, keep only English alphabet, numbers, and basic punctuation
    cleaned = cleaned.replace(/[^a-zA-Z0-9\s.,!?-]/g, '');
  }
  
  // Clean up multiple spaces and trim
  cleaned = cleaned.replace(/\s+/g, ' ').trim();
  
  return cleaned;
}

export const POST: RequestHandler = async ({ request, locals }) => {
  const apiKey = env['GEMINI_API_KEY'];
  if (!apiKey) {
    return error(500, { message: 'GEMINI_API_KEY is not configured' });
  }
  
  const ai = createGeminiClient(apiKey);
  const data = await request.json();
  
  const dialect = data.dialect || 'egyptian-arabic';
  const wordTypes = data.wordTypes || []; // Array of selected word types (nouns, numbers, etc.)
  const difficulty = data.difficulty || 'a1';
  const customRequest = data.customRequest || ''; // Custom user input for word types

  // Get user's saved words to exclude duplicates
  let savedArabicWords: string[] = [];
  try {
    const { sessionId, user } = await locals?.auth?.validate() || {};
    if (sessionId && user) {
      const userId = user.id;
      const { data: savedWords, error: savedWordsError } = await supabase
        .from('saved_word')
        .select('arabic_word')
        .eq('user_id', userId);
      
      if (!savedWordsError && savedWords) {
        // Normalize and clean saved words for comparison
        savedArabicWords = savedWords
          .map((word) => word.arabic_word)
          .filter(Boolean)
          .map((word) => normalizeArabicText(cleanText(word, 'arabic')))
          .filter(Boolean);
      }
    }
  } catch (err) {
    // If we can't fetch saved words, continue without exclusion (non-critical)
    console.warn('Could not fetch saved words for duplicate exclusion:', err);
  }

  // Map difficulty levels to descriptions
  const getDifficultyDescription = (level: string): string => {
    switch (level.toLowerCase()) {
      case 'a1':
      case 'beginner':
        return 'A1 (Beginner) - Use very basic vocabulary';
      case 'a2':
        return 'A2 (Elementary) - Use elementary vocabulary';
      case 'b1':
      case 'intermediate':
        return 'B1 (Intermediate) - Use intermediate vocabulary';
      case 'b2':
        return 'B2 (Upper Intermediate) - Use upper intermediate vocabulary';
      case 'c1':
      case 'advanced':
        return 'C1 (Advanced) - Use advanced vocabulary';
      case 'c2':
        return 'C2 (Proficient) - Use proficient-level vocabulary';
      default:
        return 'A1 (Beginner) - Use very basic vocabulary';
    }
  };

  // Dialect-specific configurations
  const dialectConfigs = {
    'egyptian-arabic': {
      name: 'EGYPTIAN',
      wordList: commonWords,
      commonWordsInstruction: 'Here are 3000 of the most common words in Egyptian Arabic, please use these words:',
      wordListInstruction: 'please only use the words in the common words list.'
    },
    'fusha': {
      name: 'MODERN STANDARD ARABIC (FUSHA)',
      wordList: [],
      commonWordsInstruction: '',
      wordListInstruction: 'Please use formal Modern Standard Arabic vocabulary.'
    },
    'levantine': {
      name: 'LEVANTINE ARABIC',
      wordList: [],
      commonWordsInstruction: '',
      wordListInstruction: 'Please use vocabulary common in Levantine Arabic conversations.'
    },
    'darija': {
      name: 'MOROCCAN DARIJA',
      wordList: [],
      commonWordsInstruction: '',
      wordListInstruction: 'Please use vocabulary common in Moroccan Darija conversations.'
    },
    'iraqi': {
      name: 'IRAQI ARABIC',
      wordList: [],
      commonWordsInstruction: '',
      wordListInstruction: 'Please use vocabulary common in Iraqi Arabic conversations.'
    },
    'khaleeji': {
      name: 'GULF ARABIC (KHALEEJI)',
      wordList: [],
      commonWordsInstruction: '',
      wordListInstruction: 'Please use vocabulary common in Gulf Arabic conversations.'
    },
    'saudi': {
      name: 'SAUDI HIJAZI ARABIC',
      wordList: [],
      commonWordsInstruction: '',
      wordListInstruction: 'Please use vocabulary common in Saudi Hijazi Arabic conversations.'
    }
  } as const;

  const config = dialectConfigs[dialect as keyof typeof dialectConfigs] || dialectConfigs['egyptian-arabic'];

  // Build word types section
  let wordTypesSection = '';
  if (wordTypes.length > 0) {
    wordTypesSection = `
      
      WORD TYPES TO GENERATE: Please generate words from these categories: ${wordTypes.join(', ')}.
      
      IMPORTANT: 
      - Generate a diverse mix of words from the selected categories
      - Each word should be a single word (not a phrase or sentence)
      - Ensure words are appropriate for ${getDifficultyDescription(difficulty)} level
      - Make sure words are commonly used and practical for language learning
    `;
  }

  // Build custom request section
  let customRequestSection = '';
  if (customRequest.trim()) {
    customRequestSection = `
      
      ADDITIONAL REQUIREMENTS: ${customRequest}
      
      Please incorporate these specific requirements when generating words.
    `;
  }

  // Build word list section if available
  let wordListSection = '';
  if (config.wordList && config.wordList.length > 0) {
    const randomWords = [...config.wordList]
      .sort(() => Math.random() - 0.5)
      .slice(0, Math.min(500, config.wordList.length))
      .map((word: any) => word.arabic || word)
      .filter(Boolean);
    
    if (randomWords.length > 0) {
      wordListSection = `
      
      ${config.commonWordsInstruction}
      
      ${randomWords.slice(0, 200).join(', ')}
      
      ${config.wordListInstruction}
      `;
    }
  }

  // Build exclusion section for saved words
  let exclusionSection = '';
  if (savedArabicWords.length > 0) {
    // Limit to first 500 words to avoid prompt being too long
    const wordsToExclude = savedArabicWords.slice(0, 500);
    exclusionSection = `
    
    CRITICAL: DO NOT GENERATE ANY OF THESE WORDS (user already has them saved):
    ${wordsToExclude.join(', ')}
    
    You MUST generate 20 NEW words that are NOT in the list above. If you generate any duplicate words, the request will fail.
    `;
  }

  let question = `
    Give me 10 individual words in ${config.name} dialect.

    ${wordTypesSection}

    ${customRequestSection}

    DIFFICULTY LEVEL: ${getDifficultyDescription(difficulty)}

    ${wordListSection}

    ${exclusionSection}


    Can you make sure that there are no diacritics in the arabic words. Nothing like [أَ إِ آ] please. (THIS is very important)
    
    Can you make sure that the transliterations don't use anything other than the english alphabet.

    Can you make sure that no other text is returned other than the requested words as a json object.

    Please do not include any punctuation in the arabic words. Only letters and spaces (for compound words if necessary).

    IMPORTANT FORMAT REQUIREMENTS:
    - Each word must be a single word (not a phrase)
    - Return as JSON object with a "words" array
    - Each word object must have: "arabic", "english", "transliteration"
    - Example format: {"words": [{"arabic": "بيت", "english": "house", "transliteration": "bayt"}, ...]}

    Generate exactly 10 words.
  `;

  try {
    const systemPrompt = "You are a helpful assistant that generates Arabic vocabulary words for language learners. Always return valid JSON.";
    const fullPrompt = `${systemPrompt}\n\n${question}`;

    const wordsSchema = createWordsSchema();
    const response = await generateContentWithRetry(ai, {
      model: "gemini-2.5-flash",
      contents: fullPrompt,
      config: {
        systemInstruction: getDialectSystemInstruction(dialect, learnerVariety(locals, dialect)),
        temperature: 0.7,
        maxOutputTokens: 8192,
        responseMimeType: 'application/json',
        responseJsonSchema: wordsSchema.jsonSchema
      }
    });

    const content = response.text;
    if (!content) {
      throw new Error('No content received from Gemini');
    }

    let parsed;
    try {
      parsed = fixQafTransliterations(parseJsonFromGeminiResponse(content, wordsSchema.zodSchema), dialect);
    } catch (parseError) {
      throw new Error('Failed to parse JSON response');
    }

    // Clean and validate words
    let words = (parsed.words || []).map((word: any) => {
      if (!word.arabic || !word.english || !word.transliteration) {
        return null;
      }

      return {
        arabic: cleanText(word.arabic, 'arabic'),
        english: cleanText(word.english, 'english'),
        transliteration: cleanText(word.transliteration, 'transliteration')
      };
    }).filter((word: any) => word && word.arabic && word.english && word.transliteration);

    // Filter out duplicates with saved words (safety check)
    if (savedArabicWords.length > 0) {
      const normalizedSavedWords = new Set(savedArabicWords);
      words = words.filter((word: any) => {
        const normalizedArabic = normalizeArabicText(word.arabic);
        return !normalizedSavedWords.has(normalizedArabic);
      });
    }

    // Also filter duplicates within the generated words themselves
    const seenArabic = new Set<string>();
    words = words.filter((word: any) => {
      const normalizedArabic = normalizeArabicText(word.arabic);
      if (seenArabic.has(normalizedArabic)) {
        return false; // Duplicate within generated words
      }
      seenArabic.add(normalizedArabic);
      return true;
    });

    if (words.length === 0) {
      throw new Error('No valid words generated (all were duplicates or invalid)');
    }

    return json({
      message: {
        message: {
          content: JSON.stringify({ words })
        }
      }
    });
  } catch (err) {
    console.error('Error generating words:', err);
    
    // Check if it's a 503 error (model overloaded)
    if (err instanceof GeminiApiError && err.is503) {
      return error(503, { 
        message: 'Our service is experiencing high demand. Please try again in a few moments.' 
      });
    }
    
    return error(500, {
      message: err instanceof Error ? err.message : 'Failed to generate words'
    });
  }
};

