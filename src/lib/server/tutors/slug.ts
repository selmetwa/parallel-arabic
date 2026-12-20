/** Profile URLs: /tutors/<slug>. A slug must never be a dialect key, which has its own page there. */
import { isDialect } from '$lib/constants/dialects';

/** "Maryam Muhammad Mustafa" → "maryam-muhammad-mustafa"; Arabic-only names fall back to "tutor". */
export function slugBase(name: string): string {
	const base = name
		.normalize('NFKD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.split('-')
		.slice(0, 3)
		.join('-')
		.slice(0, 40)
		.replace(/-+$/, '');
	return base || 'tutor';
}

/** Pages under /tutors/ that a profile slug would be hidden behind. */
const RESERVED = new Set(['apply', 'edit', 'confirm']);

/** The first free slug for this name: the base, then base-2, base-3, ... skipping dialect keys and pages. */
export function pickSlug(name: string, taken: Set<string>): string {
	const base = slugBase(name);
	for (let n = 1; ; n++) {
		const candidate = n === 1 ? base : `${base}-${n}`;
		if (!taken.has(candidate) && !isDialect(candidate) && !RESERVED.has(candidate)) return candidate;
	}
}
