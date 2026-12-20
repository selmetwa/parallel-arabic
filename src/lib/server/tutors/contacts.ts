/**
 * Tutors' private contact details, from the tutor_contact table. RLS is on with
 * no policies, so only the server (service role) can read it, and the details
 * never reach a page: the repo is public and the table keeps them out of it.
 * Adding a tutor's contact is one row: (slug, email, whatsapp), where whatsapp
 * is the full international number, digits only.
 *
 * For local testing, TUTOR_CONTACTS overrides the table so messages don't go to
 * the real tutor:
 *   TUTOR_CONTACTS={"maryam":{"email":"you@example.com","whatsapp":"20…"}}
 */
import { env } from '$env/dynamic/private';
import { supabase } from '$lib/supabaseClient';

export interface TutorContact {
	email?: string;
	whatsapp?: string;
}

function clean(c: { email?: unknown; whatsapp?: unknown }): TutorContact {
	const email = typeof c.email === 'string' && c.email.includes('@') ? c.email.trim() : undefined;
	const whatsapp = typeof c.whatsapp === 'string' ? c.whatsapp.replace(/\D/g, '') || undefined : undefined;
	return { email, whatsapp };
}

export function parseTutorContacts(raw: string | undefined): Record<string, TutorContact> {
	if (!raw) return {};
	try {
		const parsed = JSON.parse(raw) as Record<string, { email?: unknown; whatsapp?: unknown }>;
		const out: Record<string, TutorContact> = {};
		for (const [slug, c] of Object.entries(parsed ?? {})) {
			if (c && typeof c === 'object') out[slug] = clean(c);
		}
		return out;
	} catch {
		console.error('[tutors] TUTOR_CONTACTS is not valid JSON');
		return {};
	}
}

/**
 * Contact details for these tutors, keyed by slug. A tutor with no row is missing from the result.
 * TUTOR_CONTACTS, when set, replaces the details of the tutors it names (local testing).
 */
export async function tutorContacts(slugs: string[]): Promise<Record<string, TutorContact>> {
	const overrides = parseTutorContacts(env.TUTOR_CONTACTS);
	const fromTable = slugs.filter((s) => !overrides[s]);
	let rows: Record<string, TutorContact> = {};
	if (fromTable.length) {
		const { data, error } = await supabase.from('tutor_contact').select('slug, email, whatsapp').in('slug', fromTable);
		if (error) console.error('[tutors] contact lookup failed:', error);
		rows = Object.fromEntries((data ?? []).map((row) => [row.slug as string, clean(row)]));
	}
	const picked = Object.fromEntries(slugs.filter((s) => overrides[s]).map((s) => [s, overrides[s]]));
	return { ...rows, ...picked };
}

/** Saves a tutor's contact details (a new application, or an approved WhatsApp change). */
export async function saveTutorContact(slug: string, contact: { email?: string; whatsapp?: string | null }) {
	const { error } = await supabase.from('tutor_contact').upsert({ slug, ...contact }, { onConflict: 'slug' });
	if (error) throw new Error(`Failed to save tutor contact: ${error.message}`);
}

/** The slugs whose contact email is this one, for "send me a new edit link". */
export async function slugsForEmail(email: string): Promise<string[]> {
	const { data } = await supabase.from('tutor_contact').select('slug').eq('email', email.trim().toLowerCase());
	return (data ?? []).map((r: { slug: string }) => r.slug);
}

export async function deleteTutorContact(slug: string) {
	await supabase.from('tutor_contact').delete().eq('slug', slug);
}

export async function tutorContact(slug: string): Promise<TutorContact> {
	return (await tutorContacts([slug]))[slug] ?? {};
}
