/** One rendered learning short, as written to manifest.json by scripts/shorts/upload.ts. */
export interface Short {
	id: string;
	kind: 'phrase' | 'compare' | 'root';
	/** The dialect it teaches; null for compare clips, which span all of them. */
	dialect: string | null;
	title: string;
	/** One line for VideoObject markup: what the clip teaches. */
	description: string;
	/** Public URL of the small web copy. */
	src: string;
	poster: string;
	durationSec: number;
	/** ISO 8601 with timezone (Google rejects a bare date), kept from the first upload. */
	uploadDate: string;
	learnHref: string;
	/** Root clips: the root letters, e.g. "ك ت ب", as in roots.json. */
	root?: string;
	phraseSlug?: string;
	howToSaySlug?: string;
}
