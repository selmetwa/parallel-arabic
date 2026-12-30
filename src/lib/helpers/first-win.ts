import { userLevel, userXp } from '$lib/store/xp-store';

/** The first conversation in onboarding counts: XP, and day one of their streak. Returns the XP awarded. */
export async function awardFirstWin(): Promise<number> {
	try {
		const res = await fetch('/api/award-xp', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ eventType: 'onboarding_conversation' })
		});
		const result = await res.json();
		if (!result.success) return 0;
		userXp.set(result.newTotalXp);
		if (result.leveledUp) userLevel.set(result.newLevel);
		return result.xpAwarded;
	} catch {
		// XP is non-critical.
		return 0;
	}
}
