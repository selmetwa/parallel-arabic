import { describe, expect, it } from 'vitest';
import type { Tutor } from '$lib/constants/tutors';
import { tutorListJsonLd, tutorProfileJsonLd } from './tutor-seo';

const maryam: Tutor = {
	slug: 'maryam',
	name: 'Maryam Muhammad Mustafa',
	firstName: 'Maryam',
	from: 'Egypt',
	dialects: ['fusha', 'egyptian-arabic'],
	headline: 'Fusha and Egyptian Arabic teacher, Al-Azhar University graduate',
	about: ['I use a simple, structured, and interactive teaching method.'],
	credentials: ["Bachelor's Degree in Arabic Language, Al-Azhar University"],
	jobTitle: 'Arabic language teacher',
	alumniOf: 'Al-Azhar University'
};

describe('tutorProfileJsonLd', () => {
	it('describes the tutor from their own profile', () => {
		const ld = tutorProfileJsonLd(maryam);
		expect(ld['@type']).toBe('ProfilePage');
		expect(ld.mainEntity).toMatchObject({
			'@type': 'Person',
			name: 'Maryam Muhammad Mustafa',
			url: 'https://www.parallel-arabic.com/tutors/maryam',
			alumniOf: { name: 'Al-Azhar University' },
			knowsAbout: ['Modern Standard Arabic', 'Egyptian Arabic']
		});
	});

	it('adds the photo when the tutor has one, and leaves it out otherwise', () => {
		expect(tutorProfileJsonLd({ ...maryam, photoUrl: 'https://x/p.webp' }).mainEntity).toMatchObject({ image: 'https://x/p.webp' });
		expect(tutorProfileJsonLd(maryam).mainEntity).not.toHaveProperty('image');
	});

	it('never claims ratings or reviews', () => {
		const json = JSON.stringify(tutorProfileJsonLd(maryam));
		expect(json).not.toMatch(/aggregateRating|review/i);
	});
});

describe('tutorListJsonLd', () => {
	it('lists the tutors and adds the FAQ when given', () => {
		const ld = tutorListJsonLd('https://www.parallel-arabic.com/tutors', 'Arabic tutors', [maryam], [
			{ question: 'Q?', answer: 'A.' }
		]);
		expect(ld['@graph'][0]).toMatchObject({ '@type': 'ItemList', numberOfItems: 1 });
		expect(ld['@graph'][1]).toMatchObject({ '@type': 'FAQPage' });
	});

	it('leaves the FAQ out when there is none', () => {
		expect(tutorListJsonLd('u', 'n', [maryam])['@graph']).toHaveLength(1);
	});
});
