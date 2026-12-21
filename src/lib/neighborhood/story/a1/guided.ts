/**
 * A1 chapters 3–10: real conversations with the cast, built on the A1
 * speaking units (content/speaking-v2/egyptian-arabic/eg-a1-*.json). The help
 * fades: English goes behind a tap from chapter 5, and in the big day the
 * replies to tap hide behind Help.
 */
import type { Chapter, Support } from '../types';

const EARLY: Support = { english: 'shown', translit: 'shown', suggestions: 'shown', slow: true };
const MIDDLE: Support = { english: 'tap', translit: 'shown', suggestions: 'shown', slow: false };
const BIG_DAY: Support = { english: 'tap', translit: 'shown', suggestions: 'help', slow: false };

export const flat: Chapter = {
	id: 'a1-flat',
	number: 3,
	level: 'A1',
	title: 'Your new flat',
	brief: 'Am Sayed shows you round the flat. Ask what things are.',
	units: ['eg-a1-u12', 'eg-a1-u04'],
	walk: 'street',
	learn: [
		{ id: 'da-eh', arabic: 'ده إيه؟', transliteration: 'da eh?', english: "What's this? (a masculine thing)" },
		{ id: 'di-eh', arabic: 'دي إيه؟', transliteration: 'di eh?', english: "What's this? (a feminine thing)" },
		{ id: 'fen', arabic: 'فين المَطْبَخ؟', transliteration: 'fen el-matbakh?', english: "Where's the kitchen?" },
		{ id: 'oda', arabic: 'أوضَة', transliteration: 'oda', english: 'Room' },
		{ id: 'hammam', arabic: 'حَمّام', transliteration: '7ammam', english: 'Bathroom' },
		{ id: 'sereer', arabic: 'سِرير', transliteration: 'sereer', english: 'Bed' },
		{ id: 'helw', arabic: 'حِلْوَة أوي!', transliteration: '7elwa awi!', english: "It's really nice! (about the flat, a feminine word)" }
	],
	scenes: [
		{
			mode: 'guided',
			characterId: 'sayed',
			place: 'street',
			backdrop: 'flat',
			brief: "Find Am Sayed by the door: he'll show you the flat",
			setting:
				'You have walked the player up to their new flat on the third floor and are showing them round: a living room with an old sofa (كنبة), a small kitchen (مطبخ) with a gas cooker (بوتاجاز), a bathroom (حمام) with a water heater (سخان) that needs a kick to work, and a bedroom (أوضة النوم) with a bed (سرير) and a big window (شباك) onto the street. Point at things with ده / دي / دول and name them. Ask if they like it.',
			goals: ['Ask what something is ("What\'s this?")', 'Ask where the kitchen is', 'Say you like the flat'],
			targetWords: ['ده', 'دي', 'دول', 'أوضة', 'مطبخ', 'حمام', 'سرير', 'شباك', 'كنبة']
		}
	],
	support: EARLY,
	after: ['a1-meet-sayed'],
	doneEvent: 'Am Sayed showed the new tenant round their flat; they liked it.'
};

export const breakfast: Chapter = {
	id: 'a1-breakfast',
	number: 4,
	level: 'A1',
	title: 'Breakfast at the cart',
	brief: 'A friend is coming over. Get breakfast for two from Om Hassan.',
	units: ['eg-a1-u15', 'eg-a1-u16'],
	walk: 'street',
	learn: [
		{ id: 'ayez', arabic: 'عايِز / عايْزَة...', transliteration: '3ayez / 3ayza...', english: 'I want... (said by a man / a woman)' },
		{ id: 'sandwich-ful', arabic: 'سَنْدوتْش فول', transliteration: 'sandawetsh fool', english: 'A ful sandwich' },
		{ id: 'etnen-taameya', arabic: 'اتْنين طَعْمِيَّة', transliteration: 'etnen ta3meyya', english: 'Two taameya (sandwiches)' },
		{ id: 'sandawetshat', arabic: 'سَنْدوتْشات', transliteration: 'sandawetshat', english: 'Sandwiches' },
		{ id: 'shay', arabic: 'وشاي', transliteration: 'w shay', english: 'And tea' },
		{ id: 'bekam-kollo', arabic: 'بِكام كُلُّه؟', transliteration: 'bekam kollo?', english: 'How much is it all?' }
	],
	scenes: [
		{
			mode: 'guided',
			characterId: 'hassan',
			place: 'street',
			brief: "Go to Om Hassan's cart",
			setting:
				'It is morning and the player wants breakfast for themselves and a friend who is coming over. Ask what they want, suggest ful and taameya, ask how many, and practise one vs two vs plural (سندوتش، سندوتشين، سندوتشات). Tell them the total when they ask: each sandwich is 8 pounds, tea is 5.',
			goals: ['Order a ful sandwich', 'Order two taameya sandwiches for your friend', 'Ask how much it all is'],
			targetWords: ['سندوتش', 'سندوتشين', 'سندوتشات', 'فول', 'طعمية', 'عيش', 'شاي', 'عايز', 'عايزة']
		}
	],
	support: EARLY,
	after: ['a1-flat'],
	doneEvent: "The new tenant bought breakfast for two at Om Hassan's cart."
};

export const fridge: Chapter = {
	id: 'a1-fridge',
	number: 5,
	level: 'A1',
	title: 'Stocking the fridge',
	brief: "Your fridge is empty. Shop at Hagg Mahmoud's.",
	units: ['eg-a1-u08'],
	walk: 'street',
	learn: [
		{ id: 'tamatem-hamra', arabic: 'طَماطِم حَمْرا', transliteration: 'tamatem 7amra', english: 'Red tomatoes' },
		{ id: 'gebna-beda', arabic: 'جِبْنَة بيضا', transliteration: 'gebna beda', english: 'White cheese' },
		{ id: 'kebira', arabic: 'إزازَة مَيَّة كِبيرَة', transliteration: 'ezazet mayya kebira', english: 'A big bottle of water' },
		{ id: 'soghayyar', arabic: 'صُغَيَّر / كِبير', transliteration: 'soghayyar / kebir', english: 'Small / big' },
		{ id: 'akhdar', arabic: 'أخْضَر', transliteration: 'akhdar', english: 'Green' },
		{ id: 'el-hesab', arabic: 'الحِساب كام؟', transliteration: 'el-7esab kam?', english: "What's the total?" }
	],
	scenes: [
		{
			mode: 'guided',
			characterId: 'mahmoud',
			place: 'street',
			brief: "Go to Hagg Mahmoud's shop",
			setting:
				'The player is stocking their empty fridge. Talk about colours and sizes: red or green tomatoes, white or Roumi (yellow) cheese, a big or small bottle of water. Practise adjective agreement naturally (طماطم حمرا، جبنة بيضا، إزازة كبيرة، كيس صغير). Tomatoes are 15 pounds a kilo, a quarter of white cheese 40, a big bottle of water 10.',
			goals: ['Ask for red tomatoes', 'Ask for white cheese', 'Ask for a big bottle of water', 'Ask what the total is'],
			targetWords: ['أحمر', 'حمرا', 'أبيض', 'بيضا', 'أخضر', 'كبير', 'كبيرة', 'صغير', 'صغيرة']
		}
	],
	support: MIDDLE,
	after: ['a1-breakfast'],
	doneEvent: "The new tenant filled their fridge at Hagg Mahmoud's: red tomatoes, white cheese and water."
};

export const lost: Chapter = {
	id: 'a1-lost',
	number: 6,
	level: 'A1',
	title: 'Lost in Shubra',
	brief: 'Find the language school. Ask someone on the street.',
	units: ['eg-a1-u13', 'eg-a1-u10'],
	walk: 'street',
	learn: [
		{ id: 'law-samaht', arabic: 'لَو سَمَحْت', transliteration: 'law sama7t', english: 'Excuse me / please' },
		{ id: 'fen-madrasa', arabic: 'فين مَدْرَسِة اللُّغَة؟', transliteration: 'fen madraset el-logha?', english: "Where's the language school?" },
		{ id: 'yemeen-shemal', arabic: 'يِمين / شِمال', transliteration: 'yemeen / shemal', english: 'Right / left' },
		{ id: 'ala-tool', arabic: 'على طول', transliteration: '3ala tool', english: 'Straight on' },
		{ id: 'gamb', arabic: 'جَنْب', transliteration: 'gamb', english: 'Next to' },
		{ id: 'baeed', arabic: 'بَعيد؟', transliteration: 'ba3eed?', english: 'Is it far?' },
		{ id: 'ezzay', arabic: 'إزّاي أروح؟', transliteration: 'ezzay aroo7?', english: 'How do I get there?' }
	],
	scenes: [
		{
			mode: 'guided',
			characterId: 'passerby',
			place: 'street',
			brief: 'Stop the young man walking by',
			setting:
				'The player stops you on the street: they are new and looking for the language school where their Arabic class starts today. The school is straight on, past the mosque, then on the right, next to the pharmacy, about five minutes on foot. Give directions with يمين، شمال، على طول، جنب، قدام، ورا. Answer their questions; ask them back one simple question (where are they from, what are they studying).',
			goals: ['Ask where the language school is', 'Ask if it is far', 'Thank him'],
			targetWords: ['فين', 'إزاي', 'إمتى', 'مين', 'يمين', 'شمال', 'على طول', 'جنب', 'قدام', 'ورا']
		}
	],
	support: MIDDLE,
	after: ['a1-fridge'],
	doneEvent: 'The new tenant asked Karim the way to the language school.'
};

export const classDay: Chapter = {
	id: 'a1-class',
	number: 7,
	level: 'A1',
	title: 'First day at class',
	brief: 'Salma at the language school shows you her family photos.',
	units: ['eg-a1-u14', 'eg-a1-u07'],
	walk: 'street',
	learn: [
		{ id: 'da-meen', arabic: 'ده مين؟', transliteration: 'da meen?', english: "Who's this? (a man)" },
		{ id: 'abuya-ommi', arabic: 'أبويا / أُمّي', transliteration: 'abuya / ommi', english: 'My father / my mother' },
		{ id: 'akhuya-okhti', arabic: 'أخويا / أُخْتي', transliteration: 'akhuya / okhti', english: 'My brother / my sister' },
		{ id: 'andi', arabic: 'عَنْدي أخّ واحِد', transliteration: '3andi akh wa7ed', english: 'I have one brother' },
		{ id: 'alam', arabic: 'قَلَم', transliteration: '2alam', english: 'A pen' },
		{ id: 'keshkool', arabic: 'كَشْكول', transliteration: 'keshkool', english: 'A notebook' }
	],
	scenes: [
		{
			mode: 'guided',
			characterId: 'salma',
			place: 'street',
			backdrop: 'classroom',
			brief: 'Meet Salma at the school door',
			setting:
				"It is the player's first day at the language school. Before class starts you help them settle in (they have no pen or notebook yet, you lend them one) and show them family photos on your phone: your father, your mother, your two brothers, your grandmother and your cousin Youssef from Alexandria. Ask about their family: brothers, sisters.",
			goals: ['Ask Salma for a pen or a notebook', 'Ask who someone in a photo is', 'Say how many brothers or sisters you have'],
			targetWords: ['أب', 'أم', 'أخ', 'أخت', 'جدة', 'ابن عم', 'قلم', 'كشكول', 'كتاب', 'مين']
		}
	],
	support: MIDDLE,
	after: ['a1-lost'],
	doneEvent: 'The new tenant started Arabic classes and made a friend, Salma.'
};

export const plans: Chapter = {
	id: 'a1-plans',
	number: 8,
	level: 'A1',
	title: 'Making plans',
	brief: 'Salma wants to take you out. Find a day and a time.',
	units: ['eg-a1-u09', 'eg-a1-u17', 'eg-a1-u11'],
	walk: 'street',
	learn: [
		{ id: 'yom-el-khamees', arabic: 'يوم الخَميس', transliteration: 'yom el-khamees', english: 'On Thursday' },
		{ id: 'bokra', arabic: 'بُكْرَة', transliteration: 'bokra', english: 'Tomorrow' },
		{ id: 'el-saa-kam', arabic: 'السّاعَة كام؟', transliteration: 'es-sa3a kam?', english: 'What time?' },
		{ id: 'el-saa-sabaa', arabic: 'السّاعَة سَبْعَة', transliteration: 'es-sa3a sab3a', english: "Seven o'clock" },
		{ id: 'momken', arabic: 'مُمْكِن', transliteration: 'momken', english: 'Maybe / possibly' },
		{ id: 'inshallah', arabic: 'إن شاء الله', transliteration: 'en sha2 allah', english: 'God willing (yes, hopefully)' },
		{ id: 'la-mashghool', arabic: 'لأ، أنا مَشْغول', transliteration: 'la2, ana mashghool', english: "No, I'm busy (a woman: mashghoola)" }
	],
	scenes: [
		{
			mode: 'guided',
			characterId: 'salma',
			place: 'street',
			brief: 'Salma is waiting outside the school',
			setting:
				"After class you invite the player out: a walk on the Nile corniche and koshary. Suggest days (you're busy Tuesday, free Thursday or Friday) and a time in the evening. Use days of the week, times (الساعة سبعة، بالليل، بعد المغرب) and answers like أيوه، لأ، ممكن، هشوف، إن شاء الله. Settle on a day and time.",
			goals: ['Agree on a day', 'Ask what time', 'Answer with "God willing" or "maybe"'],
			targetWords: ['الخميس', 'الجمعة', 'التلات', 'بكرة', 'الساعة', 'بالليل', 'ممكن', 'هشوف', 'إن شاء الله']
		}
	],
	support: MIDDLE,
	after: ['a1-class'],
	doneEvent: 'Salma and the new tenant made plans to walk on the corniche and eat koshary.'
};

export const week: Chapter = {
	id: 'a1-week',
	number: 9,
	level: 'A1',
	title: 'What do you do all day?',
	brief: 'Am Sayed wants to hear all about your week.',
	units: ['eg-a1-u18', 'eg-a1-u19'],
	walk: 'street',
	learn: [
		{ id: 'basha', arabic: 'بَصْحى السّاعَة سَبْعَة', transliteration: 'bas7a es-sa3a sab3a', english: "I wake up at seven o'clock" },
		{ id: 'bashrab', arabic: 'بَشْرَب شاي', transliteration: 'bashrab shay', english: 'I drink tea' },
		{ id: 'barooh', arabic: 'بَروح المَدْرَسَة', transliteration: 'baroo7 el-madrasa', english: 'I go to school' },
		{ id: 'embareh', arabic: 'امْبارِح', transliteration: 'embare7', english: 'Yesterday' },
		{ id: 'roht', arabic: 'رُحْت', transliteration: 'roo7t', english: 'I went' },
		{ id: 'akalt', arabic: 'أكَلْت', transliteration: 'akalt', english: 'I ate' },
		{ id: 'amalt-eh', arabic: 'وإنْتَ عَمَلْت إيه؟', transliteration: 'w enta 3amalt eh?', english: 'And what did you do? (to a man)' }
	],
	scenes: [
		{
			mode: 'guided',
			characterId: 'sayed',
			place: 'street',
			brief: 'Sit with Am Sayed on his bench',
			setting:
				"The player sits down next to you on the bench. You're curious about their life: what they do every day (present with b-: بتصحى، بتروح، بتشرب) and what they did yesterday or at the weekend (past: رحت، أكلت، شربت). Tell them about your own day too: you wake at dawn, drink tea, listen to the radio. Bring up what you've heard on the street (classes, the corniche plan) if you know it.",
			goals: ['Say something you do every day', 'Say something you did yesterday', 'Ask Am Sayed what he did'],
			targetWords: ['بصحى', 'بروح', 'بشرب', 'باكل', 'امبارح', 'رحت', 'أكلت', 'شربت', 'كل يوم']
		}
	],
	support: MIDDLE,
	after: ['a1-plans'],
	doneEvent: 'The new tenant told Am Sayed all about their week.'
};

export const bigDay: Chapter = {
	id: 'a1-big-day',
	number: 10,
	level: 'A1',
	title: "Big day: Salma's cousin",
	brief: "Salma is stuck at work. Pick up her cousin Youssef at the airport and bring him home.",
	units: ['eg-a1-u20', 'eg-a1-u21'],
	walk: 'airport',
	learn: [
		{ id: 'taweel', arabic: 'طَويل', transliteration: 'taweel', english: 'Tall' },
		{ id: 'naddara', arabic: 'لابِس نَضّارَة', transliteration: 'labes naddara', english: 'Wearing glasses' },
		{ id: 'da2n', arabic: 'عَنْدُه دَقْن', transliteration: '3ando da2n', english: 'He has a beard' },
		{ id: 'jacket', arabic: 'جاكِت أزْرَق', transliteration: 'jaket azra2', english: 'A blue jacket' },
		{ id: 'enta-youssef', arabic: 'إنْتَ يوسِف؟', transliteration: 'enta yousef?', english: 'Are you Youssef?' },
		{ id: 'yalla', arabic: 'يَلّا بينا', transliteration: 'yalla bina', english: "Let's go" },
		{ id: 'da-youssef', arabic: 'ده يوسِف', transliteration: 'da yousef', english: 'This is Youssef' }
	],
	scenes: [
		{
			mode: 'open',
			characterId: 'cousin',
			place: 'airport',
			brief: 'Find Youssef: tall, glasses, beard, blue jacket',
			setting:
				"You have just landed from Alexandria and are standing in arrivals looking lost. Your cousin Salma said a friend of hers would pick you up. Wait for the player to speak first; check who they are; talk about your flight (it was short, an hour) and where you're going (Shubra, near Salma). The player is A1: keep it very simple.",
			goals: ['Ask if he is Youssef', 'Tell him Salma sent you', "Ask how his flight was", "Say let's go"],
			targetWords: ['إنت يوسف', 'سلمى', 'الطيارة', 'كانت', 'كويسة', 'يلا بينا', 'شبرا']
		},
		{
			mode: 'open',
			characterId: 'reda',
			place: 'airport',
			backdrop: 'taxi',
			brief: 'Walk out to the taxis: Am Reda is there again',
			setting:
				"You are Am Reda, the taxi driver who drove the player from this airport to Shubra on their very first day. You recognise them and are delighted: they speak much more Arabic now! They have a young man with them, Youssef. Ask where they're going (Shubra), agree a price (you ask 200, settle around 120), and chat on the way: ask who Youssef is and where he's from. The player is at the end of A1: let them lead.",
			goals: ['Say where you are going', 'Agree on a price', 'Tell Am Reda who Youssef is'],
			targetWords: ['شبرا', 'بكام', 'غالي', 'مية', 'ده يوسف', 'ابن خالة', 'طويل']
		},
		{
			mode: 'open',
			characterId: 'sayed',
			place: 'street',
			brief: 'Introduce Youssef to Am Sayed',
			with: ['cousin'],
			setting:
				"The player is back on the street with Youssef, Salma's cousin, who is staying nearby. You've never met him. Ask who he is; when they describe him, tease them a little (\"tall! taller than me!\"). Offer them both tea. The player is at the end of A1: let them lead, but keep your Arabic simple.",
			goals: ['Introduce Youssef ("This is Youssef")', 'Describe him (tall, glasses, a beard...)', 'Ask Am Sayed for two teas'],
			targetWords: ['ده', 'طويل', 'قصير', 'نضارة', 'دقن', 'شعره', 'لابس', 'اتنين شاي']
		}
	],
	support: BIG_DAY,
	after: ['a1-week'],
	doneEvent: "The new tenant picked up Salma's cousin Youssef from the airport and introduced him to Am Sayed."
};
