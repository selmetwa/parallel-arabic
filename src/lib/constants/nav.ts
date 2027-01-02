export interface NavItem {
	label: string;
	href: string;
	icon: string;
}

export interface NavGroup {
	/** Small heading inside a section; none for the top items. */
	title?: string;
	items: NavItem[];
}

export interface NavSection {
	/** Shown as a heading only when the section is collapsible. */
	title: string;
	collapsible: boolean;
	groups: NavGroup[];
}

/** localStorage key for whether the Library section is open. */
export const LIBRARY_OPEN_KEY = 'pa-nav-library';

/**
 * The sidebar and mobile menu: the course, the habits that bring people back,
 * and everything else in a collapsed Library (docs/plans/2026-12-17-course-first-ui.md).
 * Dialect-specific pages link straight to the learner's dialect, so they never
 * have to pick it again.
 */
export function getNavSections(session: unknown, dialect: string): NavSection[] {
	const reference: NavItem[] = [
		{ label: 'Alphabet', href: '/alphabet', icon: '✍️' },
		{ label: 'Grammar', href: `/grammar/${dialect}`, icon: '📐' },
		{ label: 'Dictionary', href: `/dictionary/${dialect}`, icon: '🔎' },
		{ label: 'Verb Tables', href: `/${dialect}/conjugations`, icon: '📋' }
	];
	// Topic word lists only exist for Egyptian; the dictionary covers the rest.
	if (dialect === 'egyptian-arabic') {
		reference.push({ label: 'Word Lists', href: '/egyptian-arabic/vocabulary', icon: '🗒️' });
	}

	return [
		{
			title: 'Main',
			collapsible: false,
			groups: [
				{
					items: [
						{ label: 'Home', href: '/', icon: '🏠' },
						{ label: 'Course', href: `/lessons/structured/${dialect}`, icon: '📚' },
						{ label: 'Review', href: '/review', icon: '🧠' },
						{ label: 'Tutor', href: '/tutor', icon: '💬' },
						{ label: 'Games', href: '/learn/game', icon: '🎮' }
					]
				}
			]
		},
		{
			title: 'Library',
			collapsible: true,
			groups: [
				{
					title: 'Practice',
					items: [
						{ label: 'Stories', href: '/stories', icon: '📖' },
						{ label: 'Sentences', href: '/sentences', icon: '📝' },
						{ label: 'Scenarios', href: '/scenarios', icon: '🗣️' },
						{ label: 'Speak', href: '/speak', icon: '🎤' },
						{ label: 'Watch', href: '/watch', icon: '▶️' },
						{ label: 'Conjugation Drill', href: '/conjugations', icon: '🔄' },
						{ label: 'Find a Tutor', href: '/tutors', icon: '🧑‍🏫' }
					]
				},
				{ title: 'Reference', items: reference },
				{
					title: 'Yours',
					items: [
						{ label: 'Custom Lessons', href: '/lessons/custom', icon: '🧩' },
						{ label: 'Tutor Notes', href: '/notes', icon: '📒' },
						{ label: 'Daily Diary', href: '/daily-diary', icon: '📔' },
						{ label: 'My words', href: '/review/all-words', icon: '🗂️' },
						{ label: 'History', href: '/history', icon: '📜' }
					]
				}
			]
		},
		{
			title: 'Account',
			collapsible: false,
			groups: [
				{
					items: [
						session
							? { label: 'Profile', href: '/profile', icon: '👤' }
							: { label: 'Login', href: '/login', icon: '🔐' }
					]
				}
			]
		}
	];
}

/**
 * The one nav item for this path: the longest href it starts with, so
 * /review/all-words highlights "My words" and not "Review" too.
 */
export function activeNavHref(sections: NavSection[], pathname: string): string | null {
	let best: string | null = null;
	for (const section of sections) {
		for (const group of section.groups) {
			for (const { href } of group.items) {
				const hit = href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
				if (hit && (!best || href.length > best.length)) best = href;
			}
		}
	}
	return best;
}

/** Whether the path is one of a section's pages, so a collapsed section opens for it. */
export function sectionHasHref(section: NavSection, href: string | null): boolean {
	return !!href && section.groups.some((g) => g.items.some((i) => i.href === href));
}
