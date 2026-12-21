/**
 * A signed-in player's Neighborhood: story progress, street news, today's
 * conversation turns, and what each neighbor remembers. Tables come from
 * docs/sql/2026-12-19-neighborhood.sql. Until it runs, reads come back empty
 * and writes are skipped, so the street still works, it just forgets.
 */
import { supabase } from '$lib/supabaseClient';
import type { CharacterId } from '$lib/neighborhood/cast';
import { v4 as uuidv4 } from 'uuid';
import { chapterWords, emptyWorld, parseWorld, type WorldState } from '$lib/neighborhood/chapters';
import type { Chapter } from '$lib/neighborhood/story/types';
import { stripArabicDiacritics } from '$lib/utils/arabic-normalization';
import { mergeFacts, parseMemories, type Memories } from '$lib/neighborhood/memory';

export interface StoredNeighborhood {
	world: WorldState;
	memories: Memories;
	/** Conversation turns used today (UTC). */
	turnsToday: number;
	visits: number;
	/** False until the tables exist: the page then keeps the world itself, as when signed out. */
	persisted: boolean;
}

/** UTC calendar day, for the daily turn allowance. */
export function todayKey(now = Date.now()): string {
	return new Date(now).toISOString().slice(0, 10);
}

let warned = false;
function missingTable(error: { code?: string; message?: string } | null): boolean {
	if (!error) return false;
	// 42P01: undefined table. PGRST205: PostgREST can't find it in its schema cache.
	if (error.code === '42P01' || error.code === 'PGRST205') {
		if (!warned) console.warn('[neighborhood] tables missing; run docs/sql/2026-12-19-neighborhood.sql');
		warned = true;
		return true;
	}
	return false;
}

export async function loadNeighborhood(userId: string, dialect: string): Promise<StoredNeighborhood> {
	const empty: StoredNeighborhood = { world: emptyWorld(), memories: {}, turnsToday: 0, visits: 0, persisted: false };
	const [state, memory] = await Promise.all([
		supabase
			.from('neighborhood_state')
			.select('world, turns_day, turns, visits')
			.eq('user_id', userId)
			.eq('dialect', dialect)
			.maybeSingle(),
		supabase
			.from('neighborhood_memory')
			.select('character_id, facts')
			.eq('user_id', userId)
			.eq('dialect', dialect)
	]);
	if (missingTable(state.error) || missingTable(memory.error)) return empty;
	if (state.error) console.error('[neighborhood] load state:', state.error);
	if (memory.error) console.error('[neighborhood] load memory:', memory.error);

	const raw: Record<string, unknown> = {};
	for (const row of memory.data ?? []) raw[row.character_id] = row.facts;

	return {
		world: parseWorld(state.data?.world),
		memories: parseMemories(raw),
		turnsToday: state.data?.turns_day === todayKey() ? (state.data?.turns ?? 0) : 0,
		visits: state.data?.visits ?? 0,
		persisted: true
	};
}

/** Saves progress and counts the turn just taken. */
export async function saveTurn(userId: string, dialect: string, world: WorldState, turnsToday: number) {
	const { error } = await supabase.from('neighborhood_state').upsert(
		{
			user_id: userId,
			dialect,
			world,
			turns_day: todayKey(),
			turns: turnsToday,
			last_visit_at: Date.now()
		},
		{ onConflict: 'user_id,dialect' }
	);
	if (error && !missingTable(error)) console.error('[neighborhood] save state:', error);
}

/** Saves story progress without counting a conversation turn. */
export async function saveWorld(userId: string, dialect: string, world: WorldState) {
	const { error } = await supabase
		.from('neighborhood_state')
		.upsert({ user_id: userId, dialect, world, last_visit_at: Date.now() }, { onConflict: 'user_id,dialect' });
	if (error && !missingTable(error)) console.error('[neighborhood] save world:', error);
}

/**
 * A finished chapter counts in the course: its units are marked done (the
 * same row /api/structured-lessons/complete writes), and its words go into
 * the review queue (the same row /api/save-word writes), skipping ones saved before.
 */
export async function completeChapter(userId: string, dialect: string, chapter: Chapter) {
	const now = Math.floor(Date.now() / 1000);
	await Promise.all(
		chapter.units.map(async (topicId) => {
			const { data: existing } = await supabase
				.from('structured_lesson_progress')
				.select('id, status, completed_at')
				.eq('user_id', userId)
				.eq('topic_id', topicId)
				.eq('dialect', dialect)
				.maybeSingle();
			if (existing?.status === 'completed') return;
			const { error } = existing
				? await supabase
						.from('structured_lesson_progress')
						.update({ status: 'completed', completed_at: now, last_accessed_at: now, progress_percentage: 100, updated_at: now })
						.eq('id', existing.id)
				: await supabase.from('structured_lesson_progress').insert({
						id: uuidv4(),
						user_id: userId,
						topic_id: topicId,
						dialect,
						status: 'completed',
						started_at: now,
						completed_at: now,
						last_accessed_at: now,
						progress_percentage: 100,
						created_at: now,
						updated_at: now
					});
			if (error) console.error('[neighborhood] unit progress:', topicId, error);
		})
	);

	// Saved without tashkeel, so the same phrase from two chapters is only saved once.
	const phrases = chapterWords(chapter).map((p) => ({ ...p, plain: stripArabicDiacritics(p.arabic).replace(/\.\.\.$/, '').trim() }));
	const { data: saved } = await supabase
		.from('saved_word')
		.select('arabic_word')
		.eq('user_id', userId)
		.in('arabic_word', phrases.map((p) => p.plain));
	const have = new Set((saved ?? []).map((r) => r.arabic_word));
	const rows = phrases
		.filter((p) => !have.has(p.plain))
		.map((p) => ({
			id: uuidv4(),
			user_id: userId,
			word_id: null,
			arabic_word: p.plain,
			english_word: p.english,
			transliterated_word: p.transliteration,
			dialect,
			ease_factor: 2.5,
			interval_days: 0,
			repetitions: 0,
			next_review_date: null,
			last_review_date: null,
			is_learning: true,
			mastery_level: 0,
			created_at: Date.now()
		}));
	if (rows.length) {
		const { error } = await supabase.from('saved_word').insert(rows);
		if (error) console.error('[neighborhood] save phrases:', error);
	}
}

/** Counts a visit to the street (once per page load). */
export async function recordVisit(userId: string, dialect: string, visits: number) {
	const { error } = await supabase
		.from('neighborhood_state')
		.upsert(
			{ user_id: userId, dialect, visits: visits + 1, last_visit_at: Date.now() },
			{ onConflict: 'user_id,dialect' }
		);
	if (error && !missingTable(error)) console.error('[neighborhood] record visit:', error);
}

/** Merges new facts into what this neighbor remembers, and returns the result. */
export async function rememberFacts(
	userId: string,
	dialect: string,
	characterId: CharacterId,
	old: string[],
	fresh: string[]
): Promise<string[]> {
	const facts = mergeFacts(old, fresh);
	const { error } = await supabase.from('neighborhood_memory').upsert(
		{ user_id: userId, dialect, character_id: characterId, facts, last_talk_at: Date.now() },
		{ onConflict: 'user_id,dialect,character_id' }
	);
	if (error && !missingTable(error)) console.error('[neighborhood] save memory:', error);
	return facts;
}
