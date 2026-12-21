/**
 * A1 chapters 0–2: fixed conversations for someone who has just landed and
 * knows no Arabic. Every line is recorded in the speaker's voice
 * (scripts/generate-neighborhood-audio.ts). Each script has a `sorry` line the
 * character says to a reply that doesn't fit.
 *
 * Nobody here knows yet whether the player is a man or a woman, so lines
 * addressed to the player avoid gendered forms.
 */
import type { Chapter } from '../types';

const FULL_SUPPORT = { english: 'shown', translit: 'shown', suggestions: 'shown', slow: true } as const;

export const landing: Chapter = {
	id: 'a1-landing',
	number: 0,
	level: 'A1',
	title: 'Landing',
	brief: "You've just landed in Cairo. Get through passport control.",
	units: [],
	walk: 'airport',
	learn: [
		{ id: 'salam', arabic: 'السَّلامُ عَلَيْكُم', transliteration: 'es-salamu 3alekom', english: 'Peace be upon you (hello)' },
		{ id: 'shokran', arabic: 'شُكْرًا', transliteration: 'shokran', english: 'Thank you' },
		{ id: 'itfaddal', arabic: 'اتْفَضَّل', transliteration: 'etfaddal', english: 'Here you are (to a man)' },
		{ id: 'ana-men', arabic: 'أنا مِن أمْرِيكا', transliteration: 'ana men amrika', english: "I'm from America" },
		{ id: 'seyaha', arabic: 'سِياحَة', transliteration: 'seya7a', english: 'Tourism' },
		{ id: 'mesh-fahem', arabic: 'مِش فاهِم', transliteration: 'mesh fahem', english: "I don't understand (said by a man; a woman says mesh fahma)" }
	],
	scenes: [
		{
			mode: 'scripted',
			characterId: 'officer',
			place: 'airport',
			brief: 'Go to the passport booth',
			script: {
				id: 'a1-landing',
				lines: {
					n_hello: { speaker: 'npc', english: 'Good evening. Passport, please.' },
					n_name: { speaker: 'npc', english: 'The name?' },
					n_from: { speaker: 'npc', english: 'Nationality?' },
					n_why: { speaker: 'npc', english: 'Tourism or work?' },
					n_welcome: { speaker: 'npc', english: 'Welcome to Egypt!' },
					n_bye: { speaker: 'npc', english: "You're welcome. Go ahead." },
					sorry: { speaker: 'npc', english: 'Sorry? Again, please.' },
					y_passport: { speaker: 'you', english: 'Here you are.' },
					y_tea: { speaker: 'you', english: 'A tea, please.' },
					y_name_sam: { speaker: 'you', english: 'My name is Sam.' },
					y_name_sara: { speaker: 'you', english: 'My name is Sara.' },
					y_from_us: { speaker: 'you', english: "I'm from America." },
					y_from_uk: { speaker: 'you', english: "I'm from England." },
					y_tourism: { speaker: 'you', english: 'Tourism.' },
					y_work: { speaker: 'you', english: 'Work.' },
					y_thanks: { speaker: 'you', english: 'Thank you!' }
				},
				turns: [
					{ id: 'hello', npc: 'n_hello', choices: [{ line: 'y_passport', ok: true }, { line: 'y_tea', ok: false }] },
					{
						id: 'name',
						npc: 'n_name',
						choices: [
							{ line: 'y_name_sam', ok: true },
							{ line: 'y_name_sara', ok: true },
							{ line: 'y_tourism', ok: false }
						]
					},
					{
						id: 'from',
						npc: 'n_from',
						choices: [
							{ line: 'y_from_us', ok: true },
							{ line: 'y_from_uk', ok: true },
							{ line: 'y_thanks', ok: false }
						]
					},
					{
						id: 'why',
						npc: 'n_why',
						choices: [
							{ line: 'y_tourism', ok: true },
							{ line: 'y_work', ok: true },
							{ line: 'y_passport', ok: false }
						]
					},
					{
						id: 'welcome',
						npc: 'n_welcome',
						choices: [{ line: 'y_thanks', ok: true, reply: 'n_bye' }, { line: 'y_work', ok: false }]
					}
				],
				text: {
					n_hello: { arabic: 'مَسا الخير. الباسْبور لَو سَمَحْت.', transliteration: 'masa el-kher. el-basbor law sama7t.' },
					n_name: { arabic: 'الاسْم؟', transliteration: 'el-esm?' },
					n_from: { arabic: 'الجِنْسِيَّة؟', transliteration: 'el-gensiyya?' },
					n_why: { arabic: 'سِياحَة وَلّا شُغْل؟', transliteration: 'seya7a walla shoghl?' },
					n_welcome: { arabic: 'أهْلًا وسَهْلًا في مَصْر!', transliteration: 'ahlan wa sahlan fi masr!' },
					n_bye: { arabic: 'العَفْو. اتْفَضَّلوا.', transliteration: 'el-3afw. etfaddalu.' },
					sorry: { arabic: 'نَعَم؟ تاني لَو سَمَحْت.', transliteration: 'na3am? tani law sama7t.' },
					y_passport: { arabic: 'اتْفَضَّل.', transliteration: 'etfaddal.' },
					y_tea: { arabic: 'شاي لَو سَمَحْت.', transliteration: 'shay law sama7t.' },
					y_name_sam: { arabic: 'اسْمي سام.', transliteration: 'esmi sam.' },
					y_name_sara: { arabic: 'اسْمي سارة.', transliteration: 'esmi sara.' },
					y_from_us: { arabic: 'أنا مِن أمْرِيكا.', transliteration: 'ana men amrika.' },
					y_from_uk: { arabic: 'أنا مِن إنْجِلْتِرا.', transliteration: 'ana men engeltera.' },
					y_tourism: { arabic: 'سِياحَة.', transliteration: 'seya7a.' },
					y_work: { arabic: 'شُغْل.', transliteration: 'shoghl.' },
					y_thanks: { arabic: 'شُكْرًا!', transliteration: 'shokran!' }
				}
			}
		}
	],
	support: FULL_SUPPORT,
	after: [],
	doneEvent: 'The new tenant landed in Cairo today.'
};

export const taxi: Chapter = {
	id: 'a1-taxi',
	number: 1,
	level: 'A1',
	title: 'The taxi',
	brief: 'Get a taxi to Shubra and agree on the fare first.',
	units: ['eg-a1-u05', 'eg-a1-u06'],
	walk: 'airport',
	learn: [
		{ id: 'shubra', arabic: 'شُبْرا لَو سَمَحْت', transliteration: 'shubra law sama7t', english: 'To Shubra, please' },
		{ id: 'bekam', arabic: 'بِكام؟', transliteration: 'bekam?', english: 'How much?' },
		{ id: 'ghali', arabic: 'غالي أوي!', transliteration: 'ghali awi!', english: 'Too expensive!' },
		{ id: 'meyya', arabic: 'مِيَّة', transliteration: 'meyya', english: 'A hundred' },
		{ id: 'meteen', arabic: 'مِيتين', transliteration: 'meteen', english: 'Two hundred' },
		{ id: 'tamaneen', arabic: 'تَمانين', transliteration: 'tamaneen', english: 'Eighty' },
		{ id: 'mashi', arabic: 'ماشي', transliteration: 'mashi', english: 'OK' }
	],
	scenes: [
		{
			mode: 'scripted',
			characterId: 'reda',
			place: 'airport',
			backdrop: 'taxi',
			brief: 'Walk out to the taxis and find Am Reda',
			script: {
				id: 'a1-taxi',
				lines: {
					n_where: { speaker: 'npc', english: 'Where to?' },
					n_price: { speaker: 'npc', english: 'Two hundred pounds.' },
					n_counter: { speaker: 'npc', english: 'Eighty?! OK, a hundred and fifty.' },
					n_deal: { speaker: 'npc', english: 'Fine, a hundred. Get in.' },
					n_arrive: { speaker: 'npc', english: "Here's Shubra. A hundred, please." },
					n_change: { speaker: 'npc', english: 'And here are a hundred back.' },
					n_bye: { speaker: 'npc', english: 'Welcome to Shubra!' },
					sorry: { speaker: 'npc', english: 'Huh? Say that again?' },
					y_shubra: { speaker: 'you', english: 'To Shubra, please.' },
					y_airport: { speaker: 'you', english: 'The airport.' },
					y_expensive: { speaker: 'you', english: 'Too expensive! Eighty?' },
					y_hundred: { speaker: 'you', english: 'A hundred?' },
					y_ok: { speaker: 'you', english: 'OK.' },
					y_here: { speaker: 'you', english: 'Here you are: two hundred.' },
					y_thanks: { speaker: 'you', english: 'Thanks a lot!' }
				},
				turns: [
					{ id: 'where', npc: 'n_where', choices: [{ line: 'y_shubra', ok: true }, { line: 'y_airport', ok: false }] },
					{ id: 'price', npc: 'n_price', choices: [{ line: 'y_expensive', ok: true }, { line: 'y_thanks', ok: false }] },
					{ id: 'counter', npc: 'n_counter', choices: [{ line: 'y_hundred', ok: true }, { line: 'y_airport', ok: false }] },
					{ id: 'deal', npc: 'n_deal', choices: [{ line: 'y_ok', ok: true }, { line: 'y_expensive', ok: false }] },
					{ id: 'arrive', npc: 'n_arrive', choices: [{ line: 'y_here', ok: true }, { line: 'y_shubra', ok: false }] },
					{
						id: 'change',
						npc: 'n_change',
						choices: [{ line: 'y_thanks', ok: true, reply: 'n_bye' }, { line: 'y_hundred', ok: false }]
					}
				],
				text: {
					n_where: { arabic: 'على فين؟', transliteration: '3ala fen?' },
					n_price: { arabic: 'مِيتين جِنيه.', transliteration: 'meteen geneh.' },
					n_counter: { arabic: 'تَمانين؟! ماشي، مِيَّة وخَمْسين.', transliteration: 'tamaneen?! mashi, meyya w khamseen.' },
					n_deal: { arabic: 'خَلاص، مِيَّة. اتْفَضَّلوا.', transliteration: 'khalas, meyya. etfaddalu.' },
					n_arrive: { arabic: 'دي شُبْرا. مِيَّة جِنيه لَو سَمَحْت.', transliteration: 'di shubra. meyya geneh law sama7t.' },
					n_change: { arabic: 'ودي مِيَّة الباقي.', transliteration: 'w di meyya el-ba2i.' },
					n_bye: { arabic: 'أهْلًا بيكُم في شُبْرا!', transliteration: 'ahlan bikom fi shubra!' },
					sorry: { arabic: 'ها؟ تاني كِده؟', transliteration: 'ha? tani keda?' },
					y_shubra: { arabic: 'شُبْرا لَو سَمَحْت.', transliteration: 'shubra law sama7t.' },
					y_airport: { arabic: 'المَطار.', transliteration: 'el-matar.' },
					y_expensive: { arabic: 'غالي أوي! تَمانين؟', transliteration: 'ghali awi! tamaneen?' },
					y_hundred: { arabic: 'مِيَّة؟', transliteration: 'meyya?' },
					y_ok: { arabic: 'ماشي.', transliteration: 'mashi.' },
					y_here: { arabic: 'اتْفَضَّل، مِيتين.', transliteration: 'etfaddal, meteen.' },
					y_thanks: { arabic: 'شُكْرًا جَزيلًا!', transliteration: 'shokran gazilan!' }
				}
			}
		}
	],
	support: FULL_SUPPORT,
	after: ['a1-landing'],
	doneEvent: 'The new tenant took a taxi from the airport and haggled the fare down to a hundred.'
};

export const meetSayed: Chapter = {
	id: 'a1-meet-sayed',
	number: 2,
	level: 'A1',
	title: 'Meeting Am Sayed',
	brief: 'Introduce yourself to the doorman and get your keys.',
	units: ['eg-a1-u02', 'eg-a1-u03'],
	walk: 'street',
	learn: [
		{ id: 'aywa', arabic: 'أيْوَه', transliteration: 'aywa', english: 'Yes' },
		{ id: 'esmi', arabic: 'اسْمي...', transliteration: 'esmi...', english: 'My name is...' },
		{ id: 'tsharrafna', arabic: 'تْشَرَّفْنا', transliteration: 'tsharrafna', english: 'Nice to meet you' },
		{ id: 'enta', arabic: 'وإنْتَ؟', transliteration: 'w enta?', english: 'And you? (to a man; to a woman: w enti?)' },
		{ id: 'howwa-heyya', arabic: 'هُوَّ / هِيَّ', transliteration: 'howwa / heyya', english: 'He / she' },
		{ id: 'maa-salama', arabic: 'مَعَ السَّلامَة', transliteration: 'ma3a es-salama', english: 'Goodbye' }
	],
	scenes: [
		{
			mode: 'scripted',
			characterId: 'sayed',
			place: 'street',
			brief: 'Find Am Sayed by your building door',
			script: {
				id: 'a1-meet-sayed',
				lines: {
					n_hello: { speaker: 'npc', english: 'Welcome, welcome! The flat on the third floor?' },
					n_name: { speaker: 'npc', english: "I'm Am Sayed, the doorman. And your good name?" },
					n_from: { speaker: 'npc', english: 'Nice to meet you! And where are you from?' },
					n_keys: { speaker: 'npc', english: 'Welcome! Here are the keys. The flat is on the third floor.' },
					n_who: { speaker: 'npc', english: "That's Om Hassan, and that's Hagg Mahmoud." },
					n_me: { speaker: 'npc', english: "Me? I'm always here, by the door!" },
					sorry: { speaker: 'npc', english: 'Eh? Again?' },
					y_yes: { speaker: 'you', english: "Yes, that's me." },
					y_bye: { speaker: 'you', english: 'Goodbye.' },
					y_name_sam: { speaker: 'you', english: 'My name is Sam.' },
					y_name_sara: { speaker: 'you', english: 'My name is Sara.' },
					y_from_us: { speaker: 'you', english: "I'm from America." },
					y_from_uk: { speaker: 'you', english: "I'm from England." },
					y_thanks: { speaker: 'you', english: 'Thank you, Am Sayed.' },
					y_you: { speaker: 'you', english: 'And you, Am Sayed?' }
				},
				turns: [
					{ id: 'hello', npc: 'n_hello', choices: [{ line: 'y_yes', ok: true }, { line: 'y_bye', ok: false }] },
					{
						id: 'name',
						npc: 'n_name',
						choices: [
							{ line: 'y_name_sam', ok: true },
							{ line: 'y_name_sara', ok: true },
							{ line: 'y_bye', ok: false }
						]
					},
					{
						id: 'from',
						npc: 'n_from',
						choices: [
							{ line: 'y_from_us', ok: true },
							{ line: 'y_from_uk', ok: true },
							{ line: 'y_yes', ok: false }
						]
					},
					{ id: 'keys', npc: 'n_keys', choices: [{ line: 'y_thanks', ok: true }, { line: 'y_bye', ok: false }] },
					{
						id: 'who',
						npc: 'n_who',
						choices: [{ line: 'y_you', ok: true, reply: 'n_me' }, { line: 'y_name_sam', ok: false }]
					}
				],
				text: {
					n_hello: { arabic: 'أهْلًا وسَهْلًا! الشَّقَّة اللي في التّالِت؟', transliteration: 'ahlan wa sahlan! esh-sha22a elli fet-talet?' },
					n_name: { arabic: 'أنا عَم سَيِّد البَوّاب. والاسْم الكَريم؟', transliteration: 'ana 3am sayyed el-bawwab. wel-esm el-karim?' },
					n_from: { arabic: 'تْشَرَّفْنا! ومِنين بَقى؟', transliteration: 'tsharrafna! w menen ba2a?' },
					n_keys: { arabic: 'أهْلًا! دي المَفاتيح. الشَّقَّة في الدّور التّالِت.', transliteration: 'ahlan! di el-mafatee7. esh-sha22a fed-dor et-talet.' },
					n_who: { arabic: 'دي أُم حَسَن، وده الحاج مَحْمود.', transliteration: 'di omm 7asan, w da el-7agg ma7moud.' },
					n_me: { arabic: 'أنا؟ أنا هِنا على طول، جَنْب الباب!', transliteration: 'ana? ana hena 3ala tool, gamb el-bab!' },
					sorry: { arabic: 'إيه؟ تاني كِده؟', transliteration: 'eh? tani keda?' },
					y_yes: { arabic: 'أيْوَه، أنا.', transliteration: 'aywa, ana.' },
					y_bye: { arabic: 'مَعَ السَّلامَة.', transliteration: 'ma3a es-salama.' },
					y_name_sam: { arabic: 'اسْمي سام.', transliteration: 'esmi sam.' },
					y_name_sara: { arabic: 'اسْمي سارة.', transliteration: 'esmi sara.' },
					y_from_us: { arabic: 'أنا مِن أمْرِيكا.', transliteration: 'ana men amrika.' },
					y_from_uk: { arabic: 'أنا مِن إنْجِلْتِرا.', transliteration: 'ana men engeltera.' },
					y_thanks: { arabic: 'شُكْرًا يا عَم سَيِّد.', transliteration: 'shokran ya 3am sayyed.' },
					y_you: { arabic: 'وإنْتَ يا عَم سَيِّد؟', transliteration: 'w enta ya 3am sayyed?' }
				}
			}
		}
	],
	support: FULL_SUPPORT,
	after: ['a1-taxi'],
	doneEvent: 'The new tenant on the third floor met Am Sayed and got their keys.'
};
