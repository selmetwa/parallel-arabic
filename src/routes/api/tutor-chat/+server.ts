import { fixQafTransliterations } from '$lib/utils/qaf-transliteration';
import { TASHKEEL_FIELD, withTashkeel } from '$lib/utils/tashkeel-from-translit';
import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from '$env/dynamic/private';
import { createGeminiClient } from '$lib/server/gemini-client';
import { type Dialect } from '$lib/types/index';
import { parseJsonFromGeminiResponse } from '$lib/utils/gemini-json-parser';
import { createTutorReplySchema } from '$lib/utils/gemini-schemas';
import { generateContentWithRetry, GeminiApiError } from '$lib/utils/gemini-api-retry';
import {
  buildLearnerContext,
  formatLearnerContextForPrompt,
  getOrCreateConversation,
  saveMessage
} from '$lib/utils/tutor-memory';
import { getDialectSystemInstruction } from "$lib/data/dialect-rules-v2";
import { getOrCreateSessionConversation, sessionAllowedForms, sessionForChat, sessionPromptBlock } from "$lib/server/classroom/chat";
import { OFF_VOCAB_LIMIT, offVocabRatio } from "$lib/classroom/chat-check";
import { classroomEnabledFor } from "$lib/constants/feature-flags";
import { learnerVariety } from '$lib/server/learner-variety';

type ChatMessage = {
  role: 'user' | 'assistant';
  content: string;
};

const dialectNames: Record<Dialect, string> = {
  'fusha': 'Modern Standard Arabic (Fusha)',
  'levantine': 'Levantine Arabic',
  'darija': 'Moroccan Darija',
  'egyptian-arabic': 'Egyptian Arabic',
  'iraqi': 'Iraqi Arabic',
  'khaleeji': 'Khaleeji Arabic',
  'saudi': 'Saudi Arabic (Hijazi)'
};

type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

// Normalize whatever the profile stores ("A1", "beginner", "Upper Int.", …) to a
// CEFR level so we can calibrate response length/complexity to the learner.
function normalizeCefrLevel(input?: string | null): CefrLevel {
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
const LEVEL_GUIDANCE: Record<CefrLevel, string> = {
  A1: 'Reply with at most TWO very short sentences (about 4–8 words each): a short reaction, then ONE very easy question the student can answer in 1–3 words (yes/no, this-or-that, or "and you?"). Use only the most common, basic everyday words and simple present tense. No idioms, no subordinate clauses. Be as simple as possible.',
  A2: 'Reply with 1–2 short, simple sentences, and end with ONE simple question the student can answer in a short sentence. Use common everyday vocabulary and basic past/present tense. Keep grammar simple and avoid idioms.',
  B1: 'Reply with 2–3 sentences. You may introduce some new vocabulary when context makes it clear. Use common connectors and a mix of tenses.',
  B2: 'Reply with 3–4 sentences. Use richer, more varied vocabulary, a range of tenses, and the occasional idiom. You can touch on more abstract topics.',
  C1: 'Reply with 4–5 sentences of natural, near-native speech. Use nuanced vocabulary, idioms, and cultural references freely.',
  C2: 'Reply naturally as you would with a fluent native speaker — full complexity, nuance, idioms and sophisticated vocabulary, at whatever length fits the conversation.'
};

export const POST: RequestHandler = async ({ request, locals }) => {
  try {
    const apiKey = env['GEMINI_API_KEY'];
    if (!apiKey) {
      return error(500, { message: 'GEMINI_API_KEY is not configured' });
    }
    
    const ai = createGeminiClient(apiKey);
    const { message, dialect, conversation, conversationId: clientConversationId, proficiencyLevel: clientProficiencyLevel, variety: requestedVariety, sessionId, missions: rawMissions, analyzeUserMessage, isSetup } = await request.json();
    // /tutor: also check and translate the student's message in this same call.
    const analyzeUser = analyzeUserMessage === true;
    // Speaking-track role-plays: goals the student should complete, tracked per reply.
    const missions: string[] = Array.isArray(rawMissions)
      ? rawMissions.filter((m: unknown): m is string => typeof m === 'string' && m.trim() !== '').slice(0, 5)
      : [];

    if (!message || typeof message !== 'string') {
      return error(400, { message: 'Invalid message format' });
    }

    if (!dialect || !dialectNames[dialect as Dialect]) {
      return error(400, { message: 'Invalid dialect' });
    }

    // Get user ID from session
    // @ts-expect-error - safeGetSession exists on locals at runtime
    const { user } = await locals.safeGetSession();
    const userId = user?.id;

    // Build learner context if user is logged in
    let learnerContextString = '';
    let conversationId = clientConversationId;
    // Effective level: client-provided wins, then the stored profile, then A1.
    let level: CefrLevel = normalizeCefrLevel(clientProficiencyLevel);

    // A chat about one class session (or solo tutor notes) uses only that material.
    const session =
      typeof sessionId === 'string' && sessionId && userId
        ? await sessionForChat(userId, sessionId, classroomEnabledFor(user?.email))
        : null;
    if (sessionId && !session) {
      return error(403, { message: 'This chat is only for the student of the class, or the owner of the notes.' });
    }

    if (userId && session) {
      try {
        conversationId = conversationId || (await getOrCreateSessionConversation(userId, session.dialect, session.id));
        saveMessage(conversationId, 'user', null, message, null, null).catch(e =>
          console.error('Error saving user message:', e)
        );
      } catch (contextError) {
        console.error('Error starting session conversation:', contextError);
      }
    } else if (userId) {
      try {
        // Build learner context and get/create conversation in parallel
        const [learnerContext, resolvedId] = await Promise.all([
          buildLearnerContext(userId, dialect),
          conversationId ? Promise.resolve(conversationId) : getOrCreateConversation(userId, dialect)
        ]);
        learnerContextString = formatLearnerContextForPrompt(learnerContext);
        conversationId = resolvedId;
        if (!clientProficiencyLevel && learnerContext.profile.proficiency_level) {
          level = normalizeCefrLevel(learnerContext.profile.proficiency_level);
        }

        // Save user message without blocking the Gemini call. Role-play instructions
        // aren't something the student said, so they stay out of the history.
        if (isSetup !== true) saveMessage(conversationId, 'user', null, message, null, null).catch(e =>
          console.error('Error saving user message:', e)
        );
      } catch (contextError) {
        console.error('Error building learner context:', contextError);
        // Continue without context - don't break the chat
      }
    }

    // Build conversation history for context
    const conversationHistory: ChatMessage[] = conversation || [];
    
    // A Lebanese learner gets a tutor from Beirut who speaks Lebanese.
    const variety = learnerVariety(locals, dialect, requestedVariety);
    const dialectName = variety?.name ?? dialectNames[dialect as Dialect];
    const persona = variety
      ? ` You are from ${variety.city}. ${variety.name} is a variety of ${dialectNames[dialect as Dialect]}: the student's lessons teach general ${dialectNames[dialect as Dialect]}, so when a local word differs from what they learned, use the local one and briefly mention the general form.`
      : '';
    
    // Build adaptive system prompt with learner context
    const systemPrompt = `You are a friendly, patient, and encouraging Arabic tutor specializing in ${dialectName}.${persona} You're having a natural conversation with a student learning Arabic.

=== RESPONSE LEVEL — MOST IMPORTANT RULE ===
The student's level is ${level} (CEFR). Calibrate EVERY response to this level:
${LEVEL_GUIDANCE[level]}
This overrides any other guidance about length. A reply that is too long, or uses vocabulary/grammar above ${level}, is a failure even if otherwise correct. Stay at or just slightly above the student's level so they can follow and learn.
=== END RESPONSE LEVEL ===

${session ? `
=== CLASS MATERIAL ===
${sessionPromptBlock(session)}
=== END CLASS MATERIAL ===
` : ''}
${learnerContextString ? `
=== PERSONALIZED CONTEXT ===
${learnerContextString}
=== END CONTEXT ===

Use this context to personalize your responses:
- Reference topics from previous sessions when relevant
- Use vocabulary the student knows to build confidence
- Incorporate words they're learning to reinforce them
- Be aware of their weaknesses and help address them gently
- Adapt your language complexity to their proficiency level
` : ''}

IMPORTANT GUIDELINES:
- Students may ask questions in BOTH Arabic and English - understand and respond appropriately
- If a student asks in English (e.g., "how do I say X in Arabic", "what does Y mean", "how do you say hello"), provide a helpful response
- Always respond in ${dialectName} (Arabic text) regardless of the language the student used
- When translating English phrases to Arabic, provide the translation in ${dialectName}
- Keep responses conversational, natural, and appropriate for language learners
- Be encouraging and supportive - celebrate progress!
- Match response length and complexity to the RESPONSE LEVEL rule above — this is the authority on how long/complex your reply should be
- Use vocabulary appropriate for the student's level based on the conversation and their profile
- If the student makes mistakes, gently correct them in a helpful way
- Keep the conversation going: end most replies with a question that gives the student something to answer. At A1 and A2, EVERY reply must end with an easy question.
- Respond as if you're having a real conversation, not as a formal teacher
- Remember: you're building a relationship with this student over time

PERSONALIZATION TIPS:
- If this is a new student, welcome them warmly and ask what they'd like to learn today
- If you know their interests, try to incorporate them into the conversation
- If they've been studying for a while (high streak), acknowledge their dedication
- Only use the student's name if it's an actual name (not a number or ID)
- NEVER include random numbers, IDs, or codes in your response

EXAMPLES:
- Student: "How do I say hello in Arabic?" → Respond with the ${dialectName} greeting and maybe ask how they're doing
- Student: "What does كلمة mean?" → Explain the meaning in ${dialectName}
- Student: "مرحبا" → Respond naturally in ${dialectName}, perhaps with a follow-up question

After your Arabic response, you must also provide:
1. An English translation of your response
2. A transliteration (phonetic spelling using Latin letters) of your Arabic response
3. "arabicTashkeel": ${TASHKEEL_FIELD}

Format your response as JSON with this exact structure:
{
  "arabic": "your Arabic response here",
  "english": "English translation here",
  "transliteration": "transliteration here",
  "arabicTashkeel": "your Arabic response with tashkeel here",
  "wordAlignments": [
    { "arabic": "first Arabic word", "english": "its literal English meaning", "transliteration": "its transliteration" },
    { "arabic": "second Arabic word", "english": "its literal English meaning", "transliteration": "its transliteration" }
  ]
}

IMPORTANT: wordAlignments must have one entry per Arabic word in your response, in the same order they appear. Provide the literal/gloss English meaning for each word (not the full sentence translation).${analyzeUser ? `

=== THE STUDENT'S MESSAGE: CHECK IT, THEN RECAST ===
Also return "userMessage", your check of the student's latest message (the "User:" line at the end):
- If they wrote or spoke Arabic: "arabic" is their sentence with only objective errors fixed (spelling, conjugation, agreement, wrong word form). "english" is its translation, "transliteration" its transliteration. "feedback" briefly explains each error and its fix, always showing the Arabic with its transliteration, or is "" when there are no errors. Include "suggestedSentence" (the corrected sentence and its transliteration) ONLY when there is an objective grammar error, never for style alone.
- If they wrote English: "arabic" is a natural ${dialectName} translation of it, "english" is their text, "transliteration" is of the Arabic. "feedback" is "" (English input is not an error, so never comment on it being English). Leave out "suggestedSentence".
- userMessage.wordAlignments has one entry per word of userMessage.arabic, in order.
In YOUR reply ("arabic"), when the student made an error, recast it the way a friendly native speaker would: use the correct form naturally in your reply (e.g. the student says "I go to the market yesterday" and you answer "Oh, you went to the market yesterday? What did you buy?"). Don't lecture or explain grammar in the reply; the explanation belongs in userMessage.feedback.
=== END CHECK ===` : ''}${missions.length ? `

=== ROLE-PLAY GOALS ===
This is a role-play. Stay in character, and steer the scene so the student gets a chance at each goal. The student's goals:
${missions.map((m, i) => `${i}. ${m}`).join('\n')}
Also return "missionsDone": the numbers of EVERY goal the student has completed so far in this conversation, counting the student's message above. A goal counts when the student has said it in Arabic, even with small mistakes. Do not count a goal that only you said.
=== END ROLE-PLAY GOALS ===` : ''}`;

    // Build conversation context
    const conversationContext = conversationHistory.map((msg: ChatMessage) => 
      `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}`
    ).join('\n');
    
    const fullPrompt = `${systemPrompt}\n\n${conversationContext ? `Previous conversation:\n${conversationContext}\n\n` : ''}User: ${message}\n\nAssistant:`;

    const translationSchema = createTutorReplySchema({ missions: missions.length > 0, analyzeUser });
    type UserCheck = { arabic: string; english: string; transliteration: string; feedback: string; wordAlignments?: unknown[]; suggestedSentence?: { arabic: string; transliteration: string } };
    type TutorReply = { arabic: string; arabicTashkeel?: string; english: string; transliteration: string; wordAlignments?: unknown[]; missionsDone?: number[]; userMessage?: UserCheck };
    const ask = async (contents: string): Promise<TutorReply> => {
    const response = await generateContentWithRetry(ai, {
      model: "gemini-2.5-flash",
      contents,
      config: {
        systemInstruction: getDialectSystemInstruction(dialect, variety),
        temperature: 0.8, // Slightly higher for more natural conversation
        maxOutputTokens: 4096,
        topP: 0.9,
        // gemini-2.5-flash "thinks" by default and thinking tokens count against
        // maxOutputTokens. With this heavy prompt the model could spend the whole
        // budget thinking and return no text (finishReason MAX_TOKENS), surfacing
        // as "No response from Gemini". We don't need reasoning for this JSON reply.
        thinkingConfig: { thinkingBudget: 0 },
        responseMimeType: 'application/json',
        responseJsonSchema: translationSchema.jsonSchema
      }
    });

    const responseContent = response.text;

    console.log('Tutor response:', responseContent?.substring(0, 200));
    if (!responseContent) {
      throw new Error('No response from Gemini');
    }

    // Parse the JSON response
    let parsedResponse: TutorReply;
    try {
      parsedResponse = fixQafTransliterations(parseJsonFromGeminiResponse(responseContent, translationSchema.zodSchema), dialect) as TutorReply;
    } catch (parseError) {
      // Fallback: try raw JSON.parse without schema validation to salvage fields
      try {
        const rawParsed = JSON.parse(responseContent) as Record<string, unknown>;
        if (rawParsed && typeof rawParsed === 'object' && typeof rawParsed.arabic === 'string') {
          parsedResponse = rawParsed as TutorReply;
        } else {
          throw new Error('Missing arabic field in parsed response');
        }
      } catch {
        console.error('Tutor: failed to parse Gemini response as JSON:', responseContent?.substring(0, 200));
        throw new Error('Failed to parse AI response');
      }
    }

    // Guard: reject if any field still contains raw JSON
    const looksLikeJson = (s: string) => s.trimStart().startsWith('{') || s.trimStart().startsWith('[');
    if (looksLikeJson(parsedResponse.arabic) || looksLikeJson(parsedResponse.english)) {
      console.error('Detected raw JSON in tutor response fields, aborting');
      throw new Error('AI response contains unparsed JSON');
    }

    // Validate the response structure
    if (!parsedResponse.arabic || !parsedResponse.english || !parsedResponse.transliteration) {
      console.error('Tutor: incomplete response structure:', JSON.stringify(parsedResponse).substring(0, 200));
      throw new Error('Incomplete AI response structure');
    }
    return parsedResponse as TutorReply;
    };

    let parsedResponse = await ask(fullPrompt);
    // Session chats should stay on the class's words: log a reply that strays, and retry once.
    if (session) {
      const allowed = sessionAllowedForms(session);
      const ratio = offVocabRatio(parsedResponse.arabic, allowed);
      if (ratio > OFF_VOCAB_LIMIT) {
        console.warn('[classroom] session chat reply off the class vocabulary', { sessionId: session.id, ratio: Math.round(ratio * 100) });
        const retry = await ask(`${fullPrompt}\n\n(Your first draft used words that aren't from the class. Reply again using ONLY the class's words and very common function words.)`).catch(() => null);
        if (retry && offVocabRatio(retry.arabic, allowed) < ratio) parsedResponse = retry;
      }
    }

    // Save the tutor's response without blocking the API response
    if (userId && conversationId) {
      saveMessage(conversationId, 'tutor', parsedResponse.arabic, parsedResponse.english, parsedResponse.transliteration, null)
        .catch(e => console.error('Error saving tutor message:', e));
    }

    return json({
      arabic: parsedResponse.arabic,
      arabicTashkeel: withTashkeel(parsedResponse.arabic, parsedResponse.arabicTashkeel, parsedResponse.transliteration),
      english: parsedResponse.english,
      transliteration: parsedResponse.transliteration,
      wordAlignments: parsedResponse.wordAlignments || [],
      conversationId: conversationId || null, // Return for client to track
      ...(missions.length
        ? { missionsDone: [...new Set((parsedResponse.missionsDone ?? []).filter((i) => Number.isInteger(i) && i >= 0 && i < missions.length))] }
        : {}),
      ...(analyzeUser && parsedResponse.userMessage?.arabic ? { userMessage: parsedResponse.userMessage } : {}),
      timestamp: new Date().toISOString()
    });

  } catch (e) {
    console.error('Tutor chat error:', e);
    
    // Check if it's a 503 error (model overloaded)
    if (e instanceof GeminiApiError && e.is503) {
      return error(503, { 
        message: 'Our service is experiencing high demand. Please try again in a few moments.' 
      });
    }
    
    return error(500, { 
      message: 'I\'m having trouble responding right now. Please try again in a moment.' 
    });
  }
};
