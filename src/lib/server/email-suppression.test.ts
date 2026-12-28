import { describe, expect, it } from 'vitest';
import { isSuppressedEmail, parseSuppressionList, withoutSuppressed } from './email-suppression';

describe('email suppression', () => {
	const list = parseSuppressionList(' Blocked@Example.com , other@example.com,, ');

	it('reads a comma-separated list, ignoring case, spaces and blanks', () => {
		expect([...list]).toEqual(['blocked@example.com', 'other@example.com']);
		expect(parseSuppressionList(undefined).size).toBe(0);
	});

	it('matches the address whatever the case or spacing', () => {
		expect(isSuppressedEmail(' BLOCKED@example.com ', list)).toBe(true);
		expect(isSuppressedEmail('someone@example.com', list)).toBe(false);
	});

	it('drops suppressed recipients, including "Name <address>" forms', () => {
		expect(withoutSuppressed('blocked@example.com', list)).toEqual([]);
		expect(withoutSuppressed(['Someone <blocked@example.com>', 'a@b.com'], list)).toEqual(['a@b.com']);
	});
});
