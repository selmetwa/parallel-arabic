export const prerender = true;

/** Shown on the page and turned into FAQPage markup by the layout. */
export const load = () => ({
	faqs: [
		{
			question: 'Is the Parallel Arabic app free?',
			answer:
				'Yes, it’s free to download and you can start without a card. The free plan includes the alphabet with audio, starter vocabulary and quizzes, speaking practice and your own word bank. Pro unlocks every lesson, story and dialect, the AI Tutor and spaced-repetition review, and new learners can try it free first.'
		},
		{
			question: 'Which Arabic dialects does the app teach?',
			answer:
				'Egyptian Arabic, Levantine Arabic, Moroccan Darija, Iraqi Arabic, Gulf Arabic (Khaleeji) and Saudi Arabic (Hijazi), plus Modern Standard Arabic (Fusha). You pick one when you start and can switch at any time.'
		},
		{
			question: 'How is it different from Duolingo?',
			answer:
				'Duolingo teaches Modern Standard Arabic through fixed exercises. Parallel Arabic teaches the dialects people speak day to day, through graded stories, structured lessons and conversations with the AI Tutor, and builds your review around the words you save.'
		},
		{
			question: 'Is there an Android app?',
			answer:
				'Not yet. On Android, install the web app from Chrome: it gets its own home-screen icon and a full-screen window, and your progress is the same account as on iPhone and the web.'
		},
		{
			question: 'Do I need to know the Arabic alphabet first?',
			answer:
				'No. Stories and lessons show the transliteration and English under every Arabic word, so you can start right away. When you want to read the script, the alphabet course covers all 28 letters with audio and tracing.'
		},
		{
			question: 'How long until I can hold a conversation?',
			answer:
				'It depends on how often you practice, but short daily sessions add up quickly. You can role-play simple situations with the AI Tutor, like ordering at a café or introducing yourself, from your first week: it teaches you the key words before the conversation starts.'
		},
		{
			question: 'Does the app work offline?',
			answer:
				'No. The app opens quickly because it caches its own files, but lessons, stories and the tutor need an internet connection.'
		},
		{
			question: 'Does my progress sync between my phone and computer?',
			answer:
				'Yes. It’s one account, so your saved words, streak and lesson progress are the same on iPhone, iPad and the web.'
		}
	]
});
