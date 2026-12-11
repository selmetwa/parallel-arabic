import { error } from '@sveltejs/kit';
import { getStoryById } from '$lib/helpers/story-helpers';
import { trackActivitySimple } from '$lib/helpers/track-activity';
import { supabase } from '$lib/supabaseClient';
import { dictionaryLinksFor } from '$lib/server/dictionary';

export const load = async ({ params, locals, setHeaders, parent }) => {
  const { isSubscribed, user } = await parent();
  const session = await locals.auth.validate();
  const userId = session?.user?.id ?? null;

  const storyResult = await getStoryById(params.id);

  if (!storyResult.success || !storyResult.story) {
    console.error('Story not found:', storyResult.error);
    throw error(404, 'Story not found');
  }

  if (userId) {
    trackActivitySimple(userId, 'story', 1).catch(err => {
      console.error('Error tracking story view:', err);
    });
  }

  // Only the logged-out preview is safe to share across visitors in a CDN/shared
  // cache. Logged-in responses carry per-user data (isSubscribed, storyCompleted)
  // and must never be cached publicly, or one user's page gets served to another.
  if (!userId) {
    setHeaders({
      'Cache-Control': 'public, max-age=1800, s-maxage=7200, stale-while-revalidate=3600'
    });
  } else {
    setHeaders({
      'Cache-Control': 'private, no-store'
    });
  }

  const story = storyResult.story;

  let storyCompleted = false;
  if (userId) {
    const { data: completion } = await supabase
      .from('user_story_completion')
      .select('id')
      .eq('user_id', userId)
      .eq('story_id', params.id)
      .maybeSingle();
    storyCompleted = !!completion;
  }

  // Reopen the reader on the sentence they left, unless they finished the story.
  const initialStep =
    !storyCompleted &&
    user?.last_content_type === 'stories' &&
    user?.last_content_id === params.id &&
    typeof user?.last_content_position === 'number'
      ? user.last_content_position
      : 0;

  // Dictionary links for the story's key words, shown on the reader's cover.
  const storyAny = story as { dialect?: string; story_body?: { keyVocab?: { arabic: string; english: string }[] } };
  const vocabHrefs = await dictionaryLinksFor(
    storyAny.dialect || 'egyptian-arabic',
    (storyAny.story_body?.keyVocab ?? []).filter((word) => word.arabic && word.english)
  );

  return {
    userId,
    vocabHrefs,
    isSubscribed: isSubscribed ?? false,
    story: [story],
    storyData: story,
    storyCompleted,
    initialStep
  };
};
