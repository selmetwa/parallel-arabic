import { describe, expect, it } from 'vitest';
import { hashToken, isTokenShaped, newToken } from './tokens';

describe('tutor tokens', () => {
	it('makes long, url-safe, different tokens', () => {
		const a = newToken();
		const b = newToken();
		expect(a).not.toBe(b);
		expect(isTokenShaped(a)).toBe(true);
	});

	it('hashes the same token the same way, and differently from others', () => {
		const t = newToken();
		expect(hashToken(t)).toBe(hashToken(t));
		expect(hashToken(t)).not.toBe(hashToken(newToken()));
		expect(hashToken(t)).toMatch(/^[0-9a-f]{64}$/);
	});

	it('rejects anything that is not token-shaped', () => {
		expect(isTokenShaped('short')).toBe(false);
		expect(isTokenShaped('x'.repeat(80))).toBe(false);
		expect(isTokenShaped(`${'a'.repeat(42)}/..`)).toBe(false);
		expect(isTokenShaped(undefined)).toBe(false);
	});
});
