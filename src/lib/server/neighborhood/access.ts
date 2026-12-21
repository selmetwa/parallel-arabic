import { ADMIN_ID } from '$env/static/private';

/**
 * The Neighborhood is admin-only while it's tested: the same check as
 * /admin-panel (the signed-in user is ADMIN_ID).
 */
type Session = { sessionId?: string; user?: { id?: string } } | null;

export async function neighborhoodAllowed(locals: App.Locals): Promise<boolean> {
	// `auth` is set by hooks.server.ts but isn't in App.Locals' type.
	const { auth } = locals as unknown as { auth: { validate: () => Promise<Session> } };
	const session = await auth.validate();
	return !!session?.sessionId && session.user?.id === ADMIN_ID;
}
