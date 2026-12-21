/**
 * How much talking the Neighborhood allows. Every turn costs a model call and
 * a voice clip, so signed-out visitors get about one conversation and free
 * accounts a few a day. The daily cap is also a reason to come back tomorrow.
 */

/** v0 is one Cairo street. */
export const NEIGHBORHOOD_DIALECT = 'egyptian-arabic';

/** Player turns a signed-out browser gets, in all. */
export const ANON_TURNS = 10;
export const ANON_TURNS_COOKIE = 'nb_turns';

/** Player turns a free account gets each day (UTC). */
export const FREE_TURNS_PER_DAY = 30;
