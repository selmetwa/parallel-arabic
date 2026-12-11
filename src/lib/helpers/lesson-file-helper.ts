import { type GeneratedLesson } from '$lib/schemas/curriculum-schema';
import { type GeneratedLessonV2 } from '$lib/schemas/lesson-v2-schema';
import { supabase } from '$lib/supabaseClient';
import { getCached, setCached, deleteCached, deleteCachedByPattern } from '$lib/server/redis';

const STRUCTURED_LESSONS_BUCKET = 'structured_lesson';

// v2 lessons (heavy-practice curriculum) live under a per-dialect path prefix in
// the same bucket ({dialect}-v2/) so they never collide with legacy lessons or
// with each other. See v2Prefix() below.
const STRUCTURED_LESSON_V2_TTL = 86400; // 24 hours

// Cache TTL for structured lessons (these rarely change)
const STRUCTURED_LESSON_TTL = 86400; // 24 hours

/**
 * Normalizes dialect name for use in storage paths
 */
function normalizeDialect(dialect: string): string {
    // Convert dialect to a safe directory name
    return dialect.toLowerCase().replace(/\s+/g, '-');
}

/**
 * Saves a generated lesson to Supabase storage.
 * File structure: {dialect}/{topicId}.json
 * Invalidates relevant caches after saving.
 */
export async function saveLesson(lesson: GeneratedLesson): Promise<void> {
    if (!lesson.dialect || !lesson.topicId) {
        throw new Error('Lesson dialect and topicId are required');
    }
    
    const normalizedDialect = normalizeDialect(lesson.dialect);
    const storagePath = `${normalizedDialect}/${lesson.topicId}.json`;
    const fileContent = JSON.stringify(lesson, null, 2);
    
    const { error } = await supabase.storage
        .from(STRUCTURED_LESSONS_BUCKET)
        .upload(storagePath, fileContent, {
            contentType: 'application/json',
            upsert: true
        });
    
    if (error) {
        throw new Error(`Failed to save lesson to storage: ${error.message}`);
    }

    // Invalidate caches for this lesson
    await deleteCached(`structured_lesson:${normalizedDialect}:${lesson.topicId}`);
    await deleteCached(`structured_lesson:any:${lesson.topicId}`);
    await deleteCached('structured_lessons:existence_map');
}

/**
 * Loads a lesson by topic ID and optional dialect from Supabase storage.
 * If dialect is not provided, searches across all dialects.
 * Returns null if the file doesn't exist.
 * Uses Redis caching for improved performance (24h TTL).
 */
export async function loadLesson(topicId: string, dialect?: string): Promise<GeneratedLesson | null> {
    // Create cache key
    const cacheKey = dialect 
        ? `structured_lesson:${normalizeDialect(dialect)}:${topicId}`
        : `structured_lesson:any:${topicId}`;
    
    // Check cache first
    const cached = await getCached<GeneratedLesson>(cacheKey);
    if (cached) {
        return cached;
    }

    let lesson: GeneratedLesson | null = null;

    if (dialect) {
        const normalizedDialect = normalizeDialect(dialect);
        const storagePath = `${normalizedDialect}/${topicId}.json`;
        
        const { data, error } = await supabase.storage
            .from(STRUCTURED_LESSONS_BUCKET)
            .download(storagePath);
        
        if (error || !data) {
            return null;
        }
        
        const jsonText = await data.text();
        lesson = JSON.parse(jsonText) as GeneratedLesson;
    } else {
        // If no dialect specified, try all dialects in storage
        const dialects = ['egyptian-arabic', 'levantine', 'darija', 'fusha'];
        for (const d of dialects) {
            const normalizedDialect = normalizeDialect(d);
            const storagePath = `${normalizedDialect}/${topicId}.json`;
            
            const { data, error } = await supabase.storage
                .from(STRUCTURED_LESSONS_BUCKET)
                .download(storagePath);
            
            if (!error && data) {
                const jsonText = await data.text();
                lesson = JSON.parse(jsonText) as GeneratedLesson;
                break;
            }
        }
    }

    // Cache the result if found
    if (lesson) {
        await setCached(cacheKey, lesson, STRUCTURED_LESSON_TTL);
    }

    return lesson;
}

/**
 * Checks which lessons exist for a given list of topic IDs.
 * Reads from Supabase storage.
 * Returns a map of topicId -> { exists: boolean, dialects?: string[] }
 * If a lesson exists in multiple dialects, dialects array contains all dialects where it exists.
 * Uses Redis caching for the full lesson existence map (1 hour TTL).
 */
export async function checkExistingLessons(topicIds: string[]): Promise<Record<string, { exists: boolean; dialects?: string[] }>> {
    // Cache the full existence map (not per topic, as we usually need them all)
    const cacheKey = 'structured_lessons:existence_map';
    
    // Try to get cached existence map
    const cachedMap = await getCached<Record<string, { exists: boolean; dialects?: string[] }>>(cacheKey);
    
    if (cachedMap) {
        // Return only the requested topic IDs from the cached map
        const result: Record<string, { exists: boolean; dialects?: string[] }> = {};
        for (const id of topicIds) {
            result[id] = cachedMap[id] || { exists: false };
        }
        return result;
    }

    // Build the full existence map
    const allExisting: Record<string, { exists: boolean; dialects?: string[] }> = {};
    const dialects = ['egyptian-arabic', 'levantine', 'darija', 'fusha'];
    
    for (const dialect of dialects) {
        const normalizedDialect = normalizeDialect(dialect);
        
        try {
            // List files in the dialect folder
            const { data: files, error } = await supabase.storage
                .from(STRUCTURED_LESSONS_BUCKET)
                .list(normalizedDialect, {
                    limit: 1000,
                    sortBy: { column: 'name', order: 'asc' }
                });
            
            if (error) {
                console.warn(`[checkExistingLessons] Error listing files for dialect ${dialect}:`, error.message);
                continue;
            }
            
            if (files) {
                for (const file of files) {
                    if (file.name.endsWith('.json')) {
                        const topicId = file.name.replace('.json', '');
                        if (!allExisting[topicId]) {
                            allExisting[topicId] = { exists: true, dialects: [] };
                        }
                        if (!allExisting[topicId].dialects) {
                            allExisting[topicId].dialects = [];
                        }
                        allExisting[topicId].dialects!.push(normalizedDialect);
                    }
                }
            }
        } catch (error) {
            console.warn(`[checkExistingLessons] Error processing dialect ${dialect}:`, error);
            continue;
        }
    }
    
    // Cache the full map for 1 hour
    await setCached(cacheKey, allExisting, 3600);
    
    // Return only the requested topic IDs
    const result: Record<string, { exists: boolean; dialects?: string[] }> = {};
    for (const id of topicIds) {
        result[id] = allExisting[id] || { exists: false };
    }

    return result;
}

// ---------------------------------------------------------------------------
// v2 lessons (heavy-practice curriculum) — per dialect
// File structure: {normalizedDialect}-v2/{topicId}.json
// ---------------------------------------------------------------------------

/** Which set of v2 lessons: the regular lessons or the speaking track. */
export type LessonTrack = 'lessons' | 'speaking';

/**
 * Storage folder prefix for a dialect's v2 lessons, e.g. "egyptian-arabic-v2",
 * or "egyptian-arabic-speak" for the speaking track.
 */
export function v2Prefix(dialect: string, track: LessonTrack = 'lessons'): string {
    return `${normalizeDialect(dialect)}-${track === 'speaking' ? 'speak' : 'v2'}`;
}

/** Cache-key namespace; the regular track keeps its original keys. */
function v2CacheTag(dialect: string, track: LessonTrack): string {
    const nd = normalizeDialect(dialect);
    return track === 'speaking' ? `${nd}:speak` : nd;
}

/** Saves a v2 lesson to storage and invalidates its caches. Dialect comes from the lesson. */
export async function saveLessonV2(lesson: GeneratedLessonV2): Promise<void> {
    if (!lesson.topicId || !lesson.dialect) {
        throw new Error('Lesson topicId and dialect are required');
    }

    const track: LessonTrack = lesson.track === 'speaking' ? 'speaking' : 'lessons';
    const tag = v2CacheTag(lesson.dialect, track);
    const storagePath = `${v2Prefix(lesson.dialect, track)}/${lesson.topicId}.json`;
    const fileContent = JSON.stringify(lesson, null, 2);

    const { error } = await supabase.storage
        .from(STRUCTURED_LESSONS_BUCKET)
        .upload(storagePath, fileContent, {
            contentType: 'application/json',
            upsert: true
        });

    if (error) {
        throw new Error(`Failed to save v2 lesson to storage: ${error.message}`);
    }

    await deleteCached(`structured_lesson_v2:${tag}:${lesson.topicId}`);
    await deleteCached(`structured_lessons_v2:existence_map:${tag}`);
}

/** Loads a v2 lesson by topic ID for a dialect. Returns null if it does not exist. */
export async function loadLessonV2(
    topicId: string,
    dialect: string,
    track: LessonTrack = 'lessons'
): Promise<GeneratedLessonV2 | null> {
    const cacheKey = `structured_lesson_v2:${v2CacheTag(dialect, track)}:${topicId}`;

    const cached = await getCached<GeneratedLessonV2>(cacheKey);
    if (cached) {
        return cached;
    }

    const storagePath = `${v2Prefix(dialect, track)}/${topicId}.json`;
    const { data, error } = await supabase.storage
        .from(STRUCTURED_LESSONS_BUCKET)
        .download(storagePath);

    if (error || !data) {
        return null;
    }

    const jsonText = await data.text();
    const lesson = JSON.parse(jsonText) as GeneratedLessonV2;

    await setCached(cacheKey, lesson, STRUCTURED_LESSON_V2_TTL);
    return lesson;
}

/**
 * Checks which v2 lessons exist for a dialect and a given list of topic IDs.
 * Returns a map of topicId -> { exists: boolean }.
 */
export async function checkExistingLessonsV2(
    topicIds: string[],
    dialect: string,
    track: LessonTrack = 'lessons'
): Promise<Record<string, { exists: boolean }>> {
    const cacheKey = `structured_lessons_v2:existence_map:${v2CacheTag(dialect, track)}`;

    const cachedMap = await getCached<Record<string, { exists: boolean }>>(cacheKey);
    if (cachedMap) {
        const result: Record<string, { exists: boolean }> = {};
        for (const id of topicIds) {
            result[id] = cachedMap[id] || { exists: false };
        }
        return result;
    }

    const allExisting: Record<string, { exists: boolean }> = {};
    try {
        const { data: files, error } = await supabase.storage
            .from(STRUCTURED_LESSONS_BUCKET)
            .list(v2Prefix(dialect, track), {
                limit: 1000,
                sortBy: { column: 'name', order: 'asc' }
            });

        if (error) {
            console.warn('[checkExistingLessonsV2] Error listing v2 files:', error.message);
        } else if (files) {
            for (const file of files) {
                if (file.name.endsWith('.json')) {
                    allExisting[file.name.replace('.json', '')] = { exists: true };
                }
            }
        }
    } catch (error) {
        console.warn('[checkExistingLessonsV2] Error processing v2 lessons:', error);
    }

    await setCached(cacheKey, allExisting, 3600);

    const result: Record<string, { exists: boolean }> = {};
    for (const id of topicIds) {
        result[id] = allExisting[id] || { exists: false };
    }
    return result;
}

// ---------------------------------------------------------------------------
// Tutor-notes lessons — private, one per upload
// File structure: tutor-v2/{userId}/{id}.json
// ---------------------------------------------------------------------------

/** Saves a learner's tutor-notes lesson and returns its storage path. */
export async function saveTutorLesson(userId: string, id: string, lesson: GeneratedLessonV2): Promise<string> {
    const storagePath = `tutor-v2/${userId}/${id}.json`;
    const { error } = await supabase.storage
        .from(STRUCTURED_LESSONS_BUCKET)
        .upload(storagePath, JSON.stringify(lesson), { contentType: 'application/json', upsert: true });
    if (error) {
        throw new Error(`Failed to save tutor lesson to storage: ${error.message}`);
    }
    return storagePath;
}

/** Loads a tutor-notes lesson by its storage path. Returns null if it does not exist. */
export async function loadTutorLesson(storagePath: string): Promise<GeneratedLessonV2 | null> {
    const { data, error } = await supabase.storage.from(STRUCTURED_LESSONS_BUCKET).download(storagePath);
    if (error || !data) return null;
    return JSON.parse(await data.text()) as GeneratedLessonV2;
}

export async function deleteTutorLesson(storagePath: string): Promise<void> {
    await supabase.storage.from(STRUCTURED_LESSONS_BUCKET).remove([storagePath]);
}
