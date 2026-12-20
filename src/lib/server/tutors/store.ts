/**
 * tutor_profile access. RLS is on with no policies, so only this server (service role) can read
 * or write it. The directory reads approved profiles through a short Redis cache that every
 * approval, edit approval and hide clears.
 */
import { supabase } from '$lib/supabaseClient';
import { CACHE_KEYS, CACHE_TTL, deleteCached, getCached, setCached } from '$lib/server/redis';
import type { Tutor, TutorCurrency, TutorLink } from '$lib/constants/tutors';
import type { Dialect } from '$lib/types';
import type { TutorProfileInput } from './profile-form';
import { pickSlug } from './slug';

export const PHOTO_BUCKET = 'tutor-photos';

export type TutorStatus = 'unconfirmed' | 'pending' | 'approved' | 'rejected' | 'hidden';

/** An edit waiting for review: the profile fields plus a new photo or WhatsApp number. */
export type PendingChanges = Omit<TutorProfileInput, 'whatsapp'> & { whatsapp?: string | null; photoPath?: string | null };

export interface TutorProfileRow {
	id: string;
	slug: string;
	status: TutorStatus;
	name: string;
	first_name: string;
	country: string;
	dialects: Dialect[];
	headline: string;
	about: string[];
	credentials: string[];
	photo_path: string | null;
	price_amount: number | string | null;
	price_currency: TutorCurrency | null;
	job_title: string | null;
	alumni_of: string | null;
	works_for: string | null;
	pending_changes: PendingChanges | null;
	confirm_expires_at: string | null;
	email_confirmed_at: string | null;
	approved_at: string | null;
	reviewed_note: string | null;
	created_at: string;
	updated_at: string;
}

const COLUMNS =
	'id, slug, status, name, first_name, country, dialects, headline, about, credentials, photo_path, price_amount, price_currency, job_title, alumni_of, works_for, pending_changes, confirm_expires_at, email_confirmed_at, approved_at, reviewed_note, created_at, updated_at';

export function photoUrl(path: string | null | undefined): string | undefined {
	return path ? supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl : undefined;
}

/** The public profile, in the shape the /tutors pages use. */
export function toTutor(row: TutorProfileRow): Tutor {
	const amount = row.price_amount === null ? null : Number(row.price_amount);
	return {
		slug: row.slug,
		name: row.name,
		firstName: row.first_name,
		from: row.country,
		dialects: row.dialects,
		headline: row.headline,
		about: row.about,
		credentials: row.credentials ?? [],
		...(row.photo_path ? { photoUrl: photoUrl(row.photo_path) } : {}),
		...(amount !== null && row.price_currency ? { price: { amount, currency: row.price_currency } } : {}),
		...(row.job_title ? { jobTitle: row.job_title } : {}),
		...(row.alumni_of ? { alumniOf: row.alumni_of } : {}),
		...(row.works_for ? { worksFor: row.works_for } : {})
	};
}

// ── The directory (approved, cached) ────────────────────────────────────────

/** Every approved profile, oldest first. */
export async function listApprovedTutors(): Promise<Tutor[]> {
	const cached = await getCached<Tutor[]>(CACHE_KEYS.TUTORS_APPROVED);
	if (cached) return cached;
	const { data, error } = await supabase
		.from('tutor_profile')
		.select(COLUMNS)
		.eq('status', 'approved')
		.order('approved_at', { ascending: true });
	if (error) {
		console.error('[tutors] directory read failed:', error);
		return [];
	}
	const tutors = (data as TutorProfileRow[]).map(toTutor);
	await setCached(CACHE_KEYS.TUTORS_APPROVED, tutors, CACHE_TTL.TUTORS_APPROVED);
	return tutors;
}

export async function clearTutorCache() {
	await deleteCached(CACHE_KEYS.TUTORS_APPROVED);
}

export async function findApprovedTutor(slug: string): Promise<Tutor | undefined> {
	return (await listApprovedTutors()).find((t) => t.slug === slug);
}

export async function approvedTutorsForDialect(dialect: Dialect | null): Promise<Tutor[]> {
	const all = await listApprovedTutors();
	return dialect ? all.filter((t) => t.dialects.includes(dialect)) : all;
}

/** How many approved tutors teach each dialect, for the filter chips and the sitemap. */
export function countByDialect(tutors: Tutor[]): Record<string, number> {
	const counts: Record<string, number> = {};
	for (const t of tutors) for (const d of t.dialects) counts[d] = (counts[d] ?? 0) + 1;
	return counts;
}

/** Just enough to link to a dialect's tutors from the landing and grammar pages. */
export async function tutorLinksForDialect(dialect: Dialect): Promise<TutorLink[]> {
	return (await approvedTutorsForDialect(dialect)).map(({ slug, name, headline }) => ({ slug, name, headline }));
}

// ── Applications ────────────────────────────────────────────────────────────

async function takenSlugs(): Promise<Set<string>> {
	const { data } = await supabase.from('tutor_profile').select('slug');
	return new Set((data ?? []).map((r: { slug: string }) => r.slug));
}

/** Saves a new, unconfirmed application with a reserved slug. Retries if two take the same slug. */
export async function insertApplication(
	input: TutorProfileInput,
	opts: { confirmTokenHash: string; confirmExpiresAt: Date }
): Promise<TutorProfileRow> {
	for (let attempt = 0; attempt < 3; attempt++) {
		const slug = pickSlug(input.name, await takenSlugs());
		const { data, error } = await supabase
			.from('tutor_profile')
			.insert({
				slug,
				status: 'unconfirmed',
				name: input.name,
				first_name: input.firstName,
				country: input.country,
				dialects: input.dialects,
				headline: input.headline,
				about: input.about,
				credentials: input.credentials,
				price_amount: input.price?.amount ?? null,
				price_currency: input.price?.currency ?? null,
				confirm_token_hash: opts.confirmTokenHash,
				confirm_expires_at: opts.confirmExpiresAt.toISOString(),
				consent_at: new Date().toISOString()
			})
			.select(COLUMNS)
			.single();
		if (!error) return data as TutorProfileRow;
		if (error.code !== '23505') throw new Error(`Failed to save tutor application: ${error.message}`);
	}
	throw new Error('Failed to save tutor application: no free slug');
}

export async function setPhotoPath(id: string, path: string | null) {
	const { error } = await supabase.from('tutor_profile').update({ photo_path: path, updated_at: new Date().toISOString() }).eq('id', id);
	if (error) throw new Error(`Failed to save tutor photo: ${error.message}`);
}

export async function deleteApplication(id: string) {
	await supabase.from('tutor_profile').delete().eq('id', id).eq('status', 'unconfirmed');
}

/** Confirms an application from its email link: unconfirmed → pending. Null if invalid or expired. */
export async function confirmApplication(tokenHash: string): Promise<TutorProfileRow | null> {
	const { data, error } = await supabase
		.from('tutor_profile')
		.update({ status: 'pending', email_confirmed_at: new Date().toISOString(), confirm_token_hash: null, updated_at: new Date().toISOString() })
		.eq('confirm_token_hash', tokenHash)
		.eq('status', 'unconfirmed')
		.gt('confirm_expires_at', new Date().toISOString())
		.select(COLUMNS)
		.maybeSingle();
	if (error) console.error('[tutors] confirm failed:', error);
	return (data as TutorProfileRow | null) ?? null;
}

// ── Editing (by private link) ───────────────────────────────────────────────

export async function getBySlug(slug: string): Promise<TutorProfileRow | null> {
	const { data } = await supabase.from('tutor_profile').select(COLUMNS).eq('slug', slug).maybeSingle();
	return (data as TutorProfileRow | null) ?? null;
}

export async function getById(id: string): Promise<TutorProfileRow | null> {
	const { data } = await supabase.from('tutor_profile').select(COLUMNS).eq('id', id).maybeSingle();
	return (data as TutorProfileRow | null) ?? null;
}

export async function getByEditToken(tokenHash: string): Promise<TutorProfileRow | null> {
	const { data } = await supabase.from('tutor_profile').select(COLUMNS).eq('edit_token_hash', tokenHash).maybeSingle();
	return (data as TutorProfileRow | null) ?? null;
}

/** Issues a new edit link for a profile (the old one stops working). */
export async function setEditToken(id: string, tokenHash: string) {
	const { error } = await supabase.from('tutor_profile').update({ edit_token_hash: tokenHash }).eq('id', id);
	if (error) throw new Error(`Failed to issue edit link: ${error.message}`);
}

/**
 * Saves an edit. A live (approved or hidden) profile keeps showing its approved version and the
 * edit waits in pending_changes for review; one that isn't live yet is simply updated.
 */
export async function saveEdit(row: TutorProfileRow, changes: PendingChanges): Promise<'queued' | 'updated'> {
	const now = new Date().toISOString();
	if (row.status === 'approved' || row.status === 'hidden') {
		const { error } = await supabase.from('tutor_profile').update({ pending_changes: changes, updated_at: now }).eq('id', row.id);
		if (error) throw new Error(`Failed to save edit: ${error.message}`);
		return 'queued';
	}
	const { error } = await supabase
		.from('tutor_profile')
		.update({ ...profileColumns(changes), ...(changes.photoPath !== undefined ? { photo_path: changes.photoPath } : {}), updated_at: now })
		.eq('id', row.id);
	if (error) throw new Error(`Failed to save edit: ${error.message}`);
	return 'updated';
}

/** Hides a live profile, or shows it again. Takes effect at once. */
export async function setHidden(row: TutorProfileRow, hidden: boolean): Promise<boolean> {
	const from: TutorStatus = hidden ? 'approved' : 'hidden';
	const { data } = await supabase
		.from('tutor_profile')
		.update({ status: hidden ? 'hidden' : 'approved', updated_at: new Date().toISOString() })
		.eq('id', row.id)
		.eq('status', from)
		.select('id')
		.maybeSingle();
	await clearTutorCache();
	return !!data;
}

function profileColumns(p: Omit<TutorProfileInput, 'whatsapp'>) {
	return {
		name: p.name,
		first_name: p.firstName,
		country: p.country,
		dialects: p.dialects,
		headline: p.headline,
		about: p.about,
		credentials: p.credentials,
		price_amount: p.price?.amount ?? null,
		price_currency: p.price?.currency ?? null
	};
}

// ── Review (admin) ──────────────────────────────────────────────────────────

/** New applications waiting for review, and live profiles with an edit waiting. */
export async function listForReview(): Promise<TutorProfileRow[]> {
	const { data, error } = await supabase
		.from('tutor_profile')
		.select(COLUMNS)
		.or('status.eq.pending,pending_changes.not.is.null')
		.order('updated_at', { ascending: true });
	if (error) console.error('[tutors] review list failed:', error);
	return (data as TutorProfileRow[] | null) ?? [];
}

/** Approves a new profile, or an edit to a live one. Returns the updated row, or null if nothing was waiting. */
export async function approveProfile(
	id: string,
	extras: { jobTitle?: string; alumniOf?: string; worksFor?: string }
): Promise<{ row: TutorProfileRow; kind: 'new' | 'edit' } | null> {
	const row = await getById(id);
	if (!row) return null;
	const structured = {
		...(extras.jobTitle !== undefined ? { job_title: extras.jobTitle || null } : {}),
		...(extras.alumniOf !== undefined ? { alumni_of: extras.alumniOf || null } : {}),
		...(extras.worksFor !== undefined ? { works_for: extras.worksFor || null } : {})
	};
	const now = new Date().toISOString();
	let update: Record<string, unknown>;
	let kind: 'new' | 'edit';
	if (row.status === 'pending') {
		kind = 'new';
		update = { status: 'approved', approved_at: now, reviewed_note: null, ...structured };
	} else if (row.pending_changes && (row.status === 'approved' || row.status === 'hidden')) {
		kind = 'edit';
		const c = row.pending_changes;
		update = { ...profileColumns(c), ...(c.photoPath !== undefined ? { photo_path: c.photoPath } : {}), pending_changes: null, reviewed_note: null, ...structured };
	} else {
		return null;
	}
	const { data, error } = await supabase
		.from('tutor_profile')
		.update({ ...update, updated_at: now })
		.eq('id', id)
		.eq('updated_at', row.updated_at)
		.select(COLUMNS)
		.maybeSingle();
	if (error) throw new Error(`Failed to approve tutor: ${error.message}`);
	if (!data) return null;
	await clearTutorCache();
	return { row: data as TutorProfileRow, kind };
}

/** Rejects a new application, or discards a waiting edit (the live profile stays as it is). */
export async function rejectProfile(id: string, note: string): Promise<{ row: TutorProfileRow; kind: 'new' | 'edit' } | null> {
	const row = await getById(id);
	if (!row) return null;
	const kind = row.status === 'pending' ? 'new' : row.pending_changes ? 'edit' : null;
	if (!kind) return null;
	const update = kind === 'new' ? { status: 'rejected', reviewed_note: note || null } : { pending_changes: null, reviewed_note: note || null };
	const { data } = await supabase
		.from('tutor_profile')
		.update({ ...update, updated_at: new Date().toISOString() })
		.eq('id', id)
		.eq('updated_at', row.updated_at)
		.select(COLUMNS)
		.maybeSingle();
	return data ? { row: data as TutorProfileRow, kind } : null;
}
