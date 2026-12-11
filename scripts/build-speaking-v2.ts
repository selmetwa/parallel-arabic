#!/usr/bin/env node
/**
 * Build speaking-track lessons from hand-written sources.
 *
 *   content/speaking-v2/<dialect>/<topicId>.json   (source, committed)
 *
 * Each source holds a unit's conversations, exchanges and role-play. It is
 * combined with the unit's stored v2 lesson ({dialect}-v2/{topicId}.json, for
 * the vocab and practice sentences) by assembleSpeakingLesson.
 *
 * Usage:
 *   npm run build:speaking -- --dialect=egyptian-arabic                    # validate all
 *   npm run build:speaking -- --dialect=egyptian-arabic --only=eg-a1-u02
 *   npm run build:speaking -- --dialect=egyptian-arabic --upload           # save to storage
 *
 * Uploading writes {dialect}-speak/{topicId}.json to the structured_lesson
 * bucket, the same path saveLessonV2() uses for a speaking-track lesson.
 */
import { readdirSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { createClient as createRedis } from 'redis';
import { assembleSpeakingLesson, SPEAKING_MIN_RECURRENCE } from '../src/lib/server/assemble-speaking-v2';
import { recurrenceHistogram } from '../src/lib/server/assemble-lesson-v2';
import {
	generatedLessonV2Schema,
	speakingSourceSchema,
	type GeneratedLessonV2,
	type SpeakingSource
} from '../src/lib/schemas/lesson-v2-schema';
import { checkAlignments, checkGlosses, checkLetters } from './lib/lesson-source-checks';

dotenv.config({ path: '.env.local' });

const args = process.argv.slice(2);
const opt = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? '';
const DIALECT = opt('dialect');
const ONLY = opt('only').split(',').filter(Boolean);
const UPLOAD = args.includes('--upload');

if (!DIALECT) {
	console.error('Pass --dialect=<dialect>');
	process.exit(1);
}

const SOURCE_DIR = join('content', 'speaking-v2', DIALECT);
const norm = (s: string) => s.trim().toLowerCase();

function validate(topicId: string, source: SpeakingSource, lesson: GeneratedLessonV2): string[] {
	const glosses = lesson.vocab.map((v) => v.english);
	const at = (where: string, used: string[]) => checkGlosses(topicId, glosses, used, where);
	const problems: string[] = [...checkLetters(topicId, source)];

	source.conversations.forEach((c, i) => {
		const where = `conversations[${i}]`;
		problems.push(...at(where, c.targetWords));
		c.lines.forEach((l, j) => problems.push(...at(`${where}.lines[${j}]`, l.keyWords)));
		const said = new Set(c.lines.flatMap((l) => l.keyWords.map(norm)));
		c.targetWords
			.filter((w) => !said.has(norm(w)))
			.forEach((w) => problems.push(`${topicId}: ${where} targets "${w}" but no line has it as a keyWord`));
		if (!c.lines.some((l) => l.speaker === source.learnerRole)) {
			problems.push(`${topicId}: ${where} has no line for the learner`);
		}
		if (c.comprehension && !c.comprehension.options[c.comprehension.correctIndex]) {
			problems.push(`${topicId}: ${where}.comprehension correctIndex is out of range`);
		}
		problems.push(...checkAlignments(topicId, c.lines));
	});
	source.exchanges.forEach((e, i) => {
		problems.push(...at(`exchanges[${i}]`, [...e.targetWords, ...e.keyWords]));
		problems.push(...checkAlignments(topicId, [e.prompt, e.reply]));
	});
	problems.push(...at('roleplay', source.roleplay.targetWords));

	const inConversation = new Set(source.conversations.flatMap((c) => c.targetWords.map(norm)));
	glosses
		.filter((g) => !inConversation.has(norm(g)))
		.forEach((g) => problems.push(`${topicId}: "${g}" is not used in any conversation`));
	return problems;
}

/** Chunks (vocab-intro … next vocab-intro) that end without a conversation. */
function chunksWithoutConversation(lesson: GeneratedLessonV2): number[] {
	const types = lesson.steps.map((s) => s.type);
	const intros = types.flatMap((t, i) => (t === 'vocab-intro' ? [i] : []));
	return intros.flatMap((start, k) =>
		types.slice(start, intros[k + 1] ?? types.length).includes('conversation') ? [] : [k + 1]
	);
}

async function main() {
	if (!existsSync(SOURCE_DIR)) {
		console.error(`No source folder ${SOURCE_DIR}`);
		process.exit(1);
	}
	const url = process.env.PUBLIC_SUPABASE_URL!;
	const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
	const supabase = createClient(url, key);

	const topicIds = readdirSync(SOURCE_DIR)
		.filter((f) => f.endsWith('.json'))
		.map((f) => f.replace(/\.json$/, ''))
		.filter((id) => !ONLY.length || ONLY.includes(id))
		.sort();

	let failed = 0;
	for (const topicId of topicIds) {
		try {
			const source = speakingSourceSchema.parse(JSON.parse(readFileSync(join(SOURCE_DIR, `${topicId}.json`), 'utf-8')));
			const { data, error } = await supabase.storage.from('structured_lesson').download(`${DIALECT}-v2/${topicId}.json`);
			if (error || !data) throw new Error(`no stored v2 lesson ${DIALECT}-v2/${topicId}.json`);
			const v2 = JSON.parse(await data.text()) as GeneratedLessonV2;

			const problems = validate(topicId, source, v2);
			if (problems.length) throw new Error(problems.join('\n  '));

			const lesson = generatedLessonV2Schema.parse(assembleSpeakingLesson(v2, source));
			const min = Math.min(...Object.values(recurrenceHistogram(lesson)));
			const count = (t: string) => lesson.steps.filter((s) => s.type === t).length;
			console.log(
				`✓ ${topicId} ${lesson.title}: ${lesson.vocab.length} words, ${lesson.steps.length} steps, ` +
					`${count('conversation')} conversations, ${count('respond')} responds, min recurrence ${min}`
			);
			const gaps = chunksWithoutConversation(lesson);
			if (gaps.length) console.warn(`  ! no conversation after chunk ${gaps.join(', ')}`);
			if (min < SPEAKING_MIN_RECURRENCE) console.warn(`  ! some words come back fewer than ${SPEAKING_MIN_RECURRENCE} times`);

			if (UPLOAD) {
				const path = `${DIALECT}-speak/${topicId}.json`;
				const { error: upErr } = await supabase.storage
					.from('structured_lesson')
					.upload(path, JSON.stringify(lesson, null, 2), { contentType: 'application/json', upsert: true });
				if (upErr) throw new Error(`upload failed: ${upErr.message}`);
				console.log(`  ↑ uploaded ${path}`);
			}
		} catch (e) {
			console.error(`✗ ${topicId}: ${e instanceof Error ? e.message : e}`);
			failed++;
		}
	}
	// The app caches lessons and the list of existing ones (lesson-file-helper.ts): clear them so uploads show up.
	if (UPLOAD && process.env.REDIS_URL) {
		try {
			const redis = createRedis({ url: process.env.REDIS_URL });
			await redis.connect();
			const tag = `${DIALECT}:speak`;
			await redis.del([`structured_lessons_v2:existence_map:${tag}`, ...topicIds.map((id) => `structured_lesson_v2:${tag}:${id}`)]);
			await redis.quit();
			console.log('  cleared cached speaking lessons');
		} catch (e) {
			console.warn(`  ! could not clear the cache (new units may take an hour to show): ${e instanceof Error ? e.message : e}`);
		}
	}
	console.log(`\n${topicIds.length - failed}/${topicIds.length} speaking lessons OK`);
	if (failed) process.exit(1);
}

main();
