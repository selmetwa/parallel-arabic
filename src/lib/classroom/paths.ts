/** Where tutor accounts may go. Everything else in the learner app sends them to /classroom. */
const TUTOR_PREFIXES = [
	'/classroom',
	'/api',
	'/auth',
	'/login',
	'/logout',
	'/password-reset',
	'/privacy',
	'/terms',
	'/support',
	'/for-tutors'
];

const under = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);

export function isTutorAllowedPath(pathname: string): boolean {
	return TUTOR_PREFIXES.some((p) => under(pathname, p));
}

/** Pages with the Classroom layout instead of the learner app's nav and footer. */
export function isClassroomPath(pathname: string): boolean {
	return under(pathname, '/classroom');
}

/**
 * Student pages for work from a tutor, which is free: the hard paywall and the
 * onboarding modal leave them alone. Each page checks access itself (a solo
 * Tutor Notes lesson still needs a subscription; a session chat needs a class).
 */
export function isClassroomStudentPath(pathname: string, search: URLSearchParams): boolean {
	return (
		under(pathname, '/classroom/join') ||
		under(pathname, '/assignments') ||
		under(pathname, '/notes') ||
		(pathname === '/tutor' && search.has('session'))
	);
}
