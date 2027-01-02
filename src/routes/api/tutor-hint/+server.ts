import { fixQafTransliterations } from '$lib/utils/qaf-transliteration';
import { TASHKEEL_FIELD, withTashkeel } from '$lib/utils/tashkeel-from-translit';
import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from '$env/dynamic/private';
import { createGeminiClient } from '$lib/server/gemini-client';
import { type Dialect } from '$lib/types/index';
import { parseJsonFromGeminiResponse } from '$lib/utils/gemini-json-parser';
import { textWithTranslationSchema } from '$lib/utils/gemini-schemas';
import { generateContentWithRetry, GeminiApiError } from '$lib/utils/gemini-api-retry';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { z } from 'zod';
import { getDialectSystemInstruction } from '$lib/data/dialect-rules-v2';
import { learnerVariety } from '$lib/server/learner-variety';

type ChatMessage = {
  role: 'user' | 'assistant';
  content: string;
};

const dialectNames: Record<Dialect, string> = {
  fusha: 'Modern Standard Arabic (Fusha)',
  levantine: 'Levantine Arabic',
  darija: 'Moroccan Darija',
  'egyptian-arabic': 'Egyptian Arabic',
  iraqi: 'Iraqi Arabic',
  khaleeji: 'Khaleeji Arabic',
  saudi: 'Saudi Arabic (Hijazi)'
};

export const POST: RequestHandler = async ({ request, locals }) => {
  try {
    const apiKey = env['GEMINI_API_KEY'];
    if (!apiKey) {
      return error(500, { message: 'GEMINI_API_KEY is not configured' });
    }

    const {
      dialect,
      conversation,
      scenarioTitle,
      scenarioDescription,
      otherRole,
      proficiencyLevel,
      variety,
      goals
    } = await request.json();

    if (!dialect || !dialectNames[dialect as Dialect]) {
      return error(400, { message: 'Invalid dialect' });
    }

    const ai = createGeminiClient(apiKey);
    const dialectName = dialectNames[dialect as Dialect];
    const history: ChatMessage[] = Array.isArray(conversation) ? conversation.slice(-20) : [];
    const level = (typeof proficiencyLevel === 'string' && proficiencyLevel.trim()) ? proficiencyLevel.trim() : 'A1';

    const speakerLabel = otherRole && typeof otherRole === 'string' ? otherRole : 'Tutor';
    const conversationContext = history.length
      ? history.map((m) => `${m.role === 'user' ? 'Student' : speakerLabel}: ${m.content}`).join('\n')
      : '(no messages yet)';

    const openGoals: string[] = Array.isArray(goals)
      ? goals.filter((g: unknown): g is string => typeof g === 'string' && g.trim() !== '').slice(0, 5)
      : [];

    const scenarioBlock = scenarioTitle
      ? `SCENARIO: "${scenarioTitle}"${scenarioDescription ? ` — ${scenarioDescription}` : ''}
The student is roleplaying as themselves. The other party is "${speakerLabel}".`
      : `FREE CONVERSATION (no scripted scenario). The student is chatting with their Arabic tutor.`;

    const prompt = `You are helping an Arabic learner know what to say next in a conversation.

${scenarioBlock}

Target dialect: ${dialectName}.
Student's proficiency level: ${level} (CEFR). Calibrate vocabulary and sentence length to this level.

Recent conversation so far:
${conversationContext}

${openGoals.length ? `Goals the student still has to complete in this scenario: ${openGoals.join('; ')}. At least one option should work toward one of these goals.

` : ''}Generate THREE different options for the NEXT line the student could naturally say, based on what ${speakerLabel} just said. The MOST IMPORTANT goal: each line must KEEP THE CONVERSATION GOING and give ${speakerLabel} a clear reason to reply.

Make the three options genuinely different: e.g. one simple direct answer, one that answers and asks ${speakerLabel} something back, one that shares a new detail. Each option should do at least one of these:
- ask ${speakerLabel} a relevant question back,
- share a new detail about the student that invites a follow-up, or
- open a natural next sub-topic that fits the scenario.

Rules:
- Sound natural, not robotic. Use everyday phrasing for ${dialectName}.
- Do NOT produce dead-end / closing lines like "Thanks", "I'm good", "Okay", or goodbyes — UNLESS the conversation is genuinely meant to wrap up.
- Stay on-topic${scenarioTitle ? ` and move toward the goal of the scenario ("${scenarioTitle}")` : ''}.
- Do NOT repeat lines the student has already said, and don't just echo ${speakerLabel}'s question back unchanged.
- If a name or place would be needed, leave a "___" blank for the student to fill in.
- Calibrate to level ${level}: for A1/A2 keep it short (3-8 words) but still open-ended — usually a short question works best. For B1+ a fuller sentence with a follow-up is great.

"arabicTashkeel" is ${TASHKEEL_FIELD}.

Respond as JSON with this exact shape:
{
  "suggestions": [
    { "arabic": "...", "arabicTashkeel": "...", "transliteration": "...", "english": "..." }
  ]
}`;

    const hintSchema = z.object({ suggestions: z.array(textWithTranslationSchema.extend({ arabicTashkeel: z.string() })) });
    const schemaJson = zodToJsonSchema(hintSchema);

    const response = await generateContentWithRetry(ai, {
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        systemInstruction: getDialectSystemInstruction(dialect, learnerVariety(locals, dialect, variety)),
        temperature: 0.7,
        maxOutputTokens: 2048,
        // Disable thinking — gemini-2.5-flash's thinking tokens count against
        // maxOutputTokens and can leave no room for the actual JSON output.
        thinkingConfig: { thinkingBudget: 0 },
        responseMimeType: 'application/json',
        responseJsonSchema: schemaJson
      }
    });

    const responseContent = response.text;
    if (!responseContent) {
      throw new Error('No response from Gemini');
    }

    const parsed = fixQafTransliterations(parseJsonFromGeminiResponse(responseContent, hintSchema), dialect);

    return json({
      suggestions: parsed.suggestions
        .filter((s) => s.arabic)
        .slice(0, 3)
        .map((s) => ({ arabic: s.arabic, arabicTashkeel: withTashkeel(s.arabic, s.arabicTashkeel, s.transliteration), transliteration: s.transliteration, english: s.english }))
    });
  } catch (e) {
    console.error('Tutor hint error:', e);
    if (e instanceof GeminiApiError && e.is503) {
      return error(503, { message: 'Our service is currently busy. Please try again.' });
    }
    return error(500, { message: 'Failed to generate hint.' });
  }
};
