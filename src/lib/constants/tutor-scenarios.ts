import type { Dialect } from '$lib/types';

export interface ScenarioLine {
  speaker: 'student' | 'other';
  arabic: string;
  /** The same letters with every vowel marked, for showing and for the voice, which guesses without them. */
  arabicTashkeel: string;
  transliteration: string;
  english: string;
}

export interface ScenarioDialog {
  otherRoleEnglish: string;
  lines: ScenarioLine[];
}

export interface TutorScenario {
  id: string;
  title: string;
  emoji: string;
  description: string;
  level: 'beginner';
  /** Goals the student completes in the role-play, checked off by /api/tutor-chat. */
  missions?: string[];
  dialogs: Partial<Record<Dialect, ScenarioDialog>>;
}

export const TUTOR_SCENARIOS: TutorScenario[] = [
  {
    id: 'introducing-yourself',
    title: 'Introducing Yourself',
    emoji: '👋',
    description: 'Share your name and where you are from.',
    missions: ['Say your name', 'Say where you are from', 'Ask where they are from'],
    level: 'beginner',
    dialogs: {
      'iraqi': {
        otherRoleEnglish: 'New friend',
        lines: [
          { speaker: 'student', arabic: 'هلا، آني اسمي عمر.', arabicTashkeel: 'هَلا، آنِي اِسْمِي عُمَر.', transliteration: 'hala, aani ismi Omar.', english: "Hi, my name is Omar." },
          { speaker: 'other', arabic: 'هلا بيك عمر، تشرفنا. آني علي.', arabicTashkeel: 'هَلا بِيك عُمَر، تْشَرَّفْنا. آنِي عَلِي.', transliteration: 'hala beek Omar, tsharrafna. aani Ali.', english: "Hi Omar, nice to meet you. I'm Ali." },
          { speaker: 'student', arabic: 'آني من كندا. إنت منين؟', arabicTashkeel: 'آنِي مِن كَنَدا. إِنْتَ مْنِين؟', transliteration: 'aani min Canada. inta mineen?', english: "I'm from Canada. Where are you from?" },
          { speaker: 'other', arabic: 'آني من العراق، من بغداد.', arabicTashkeel: 'آنِي مِن الْعِراق، مِن بَغْداد.', transliteration: 'aani min il-3iraag, min Baghdad.', english: "I'm from Iraq, from Baghdad." },
          { speaker: 'student', arabic: 'تشرفت بيك يا علي!', arabicTashkeel: 'تْشَرَّفِت بِيك يا عَلِي!', transliteration: 'tsharrafit beek ya Ali!', english: "Nice to meet you, Ali!" }
        ]
      },
      'khaleeji': {
        otherRoleEnglish: 'New friend',
        lines: [
          { speaker: 'student', arabic: 'هلا، أنا اسمي عمر.', arabicTashkeel: 'هَلا، أَنا اِسْمِي عُمَر.', transliteration: 'hala, ana ismi Omar.', english: "Hi, my name is Omar." },
          { speaker: 'other', arabic: 'هلا والله عمر، تشرفنا. أنا سالم.', arabicTashkeel: 'هَلا وَالله عُمَر، تْشَرَّفْنا. أَنا سالِم.', transliteration: 'hala walla Omar, tsharrafna. ana Salem.', english: "Hi Omar, nice to meet you. I'm Salem." },
          { speaker: 'student', arabic: 'أنا من كندا. إنت منين؟', arabicTashkeel: 'أَنا مِن كَنَدا. إِنْتَ مْنِين؟', transliteration: 'ana min Canada. inta mneen?', english: "I'm from Canada. Where are you from?" },
          { speaker: 'other', arabic: 'أنا من الإمارات، من دبي.', arabicTashkeel: 'أَنا مِن الْإِمارات، مِن دُبَي.', transliteration: 'ana min il-imaraat, min Dubai.', english: "I'm from the UAE, from Dubai." },
          { speaker: 'student', arabic: 'تشرفت فيك يا سالم!', arabicTashkeel: 'تْشَرَّفْت فِيك يا سالِم!', transliteration: 'tsharraft feek ya Salem!', english: "Nice to meet you, Salem!" }
        ]
      },
      'saudi': {
        otherRoleEnglish: 'New friend',
        lines: [
          { speaker: 'student', arabic: 'أهلين، أنا اسمي عمر.', arabicTashkeel: 'أَهْلَيْن، أَنا اِسْمِي عُمَر.', transliteration: 'ahlain, ana ismi Omar.', english: "Hi, my name is Omar." },
          { speaker: 'other', arabic: 'يا هلا عمر، تشرفنا. أنا فيصل.', arabicTashkeel: 'يا هَلا عُمَر، تْشَرَّفْنا. أَنا فَيْصَل.', transliteration: 'ya hala Omar, tsharrafna. ana Faisal.', english: "Hi Omar, nice to meet you. I'm Faisal." },
          { speaker: 'student', arabic: 'أنا من كندا. وإنت من فين؟', arabicTashkeel: 'أَنا مِن كَنَدا. وَإِنْتَ مِن فِين؟', transliteration: 'ana min Canada. w-inta min feen?', english: "I'm from Canada. Where are you from?" },
          { speaker: 'other', arabic: 'أنا من السعودية، من جدة.', arabicTashkeel: 'أَنا مِن السُّعُودِيَّة، مِن جِدَّة.', transliteration: 'ana min is-su3oodiyya, min Jidda.', english: "I'm from Saudi Arabia, from Jeddah." },
          { speaker: 'student', arabic: 'تشرفت بيك يا فيصل!', arabicTashkeel: 'تْشَرَّفْت بِيك يا فَيْصَل!', transliteration: 'tsharraft beek ya Faisal!', english: "Nice to meet you, Faisal!" }
        ]
      },
      'levantine': {
        otherRoleEnglish: 'New friend',
        lines: [
          { speaker: 'student', arabic: 'مرحبا، اسمي سارة.', arabicTashkeel: 'مَرْحَبا، اِسْمِي سارَة.', transliteration: 'marhaba, ismi Sara.', english: "Hi, my name is Sara." },
          { speaker: 'other', arabic: 'أهلًا سارة، تشرفنا. أنا ريم.', arabicTashkeel: 'أَهْلًا سارَة، تْشَرَّفْنا. أَنا رِيم.', transliteration: 'ahlan Sara, tsharrafna. ana Reem.', english: "Hi Sara, nice to meet you. I'm Reem." },
          { speaker: 'student', arabic: 'أنا من كندا. وانتي من وين؟', arabicTashkeel: 'أَنا مِن كَنَدا. وِانْتِي مِن وَيْن؟', transliteration: 'ana min Canada. w-inti min wein?', english: "I'm from Canada. Where are you from?" },
          { speaker: 'other', arabic: 'أنا من لبنان، من بيروت.', arabicTashkeel: 'أَنا مِن لُبْنان، مِن بَيْرُوت.', transliteration: 'ana min Lubnan, min Beirut.', english: "I'm from Lebanon, from Beirut." },
          { speaker: 'student', arabic: 'تشرفنا فيكي يا ريم!', arabicTashkeel: 'تْشَرَّفْنا فِيكِي يا رِيم!', transliteration: 'tsharrafna feeki ya Reem!', english: 'Nice to meet you, Reem!' }
        ]
      },
      'egyptian-arabic': {
        otherRoleEnglish: 'New friend',
        lines: [
          { speaker: 'student', arabic: 'أهلاً، أنا اسمي عمر.', arabicTashkeel: 'أَهْلاً، أَنا اِسْمِي عُمَر.', transliteration: 'ahlan, ana ismi Omar.', english: "Hi, my name is Omar." },
          { speaker: 'other', arabic: 'أهلاً بيك يا عمر. أنا أحمد.', arabicTashkeel: 'أَهْلاً بِيك يا عُمَر. أَنا أَحْمَد.', transliteration: 'ahlan bik ya Omar. ana Ahmad.', english: "Hi Omar. I'm Ahmad." },
          { speaker: 'student', arabic: 'أنا من كندا. انت منين؟', arabicTashkeel: 'أَنا مِن كَنَدا. اِنْتَ مِنِين؟', transliteration: 'ana min Canada. inta mineen?', english: "I'm from Canada. Where are you from?" },
          { speaker: 'other', arabic: 'أنا من مصر، من القاهرة.', arabicTashkeel: 'أَنا مِن مَصْر، مِن الْقاهِرَة.', transliteration: 'ana min Masr, min al-Qahira.', english: "I'm from Egypt, from Cairo." },
          { speaker: 'student', arabic: 'تشرفت بيك يا أحمد!', arabicTashkeel: 'تْشَرَّفْت بِيك يا أَحْمَد!', transliteration: 'tsharraft beek ya Ahmad!', english: 'Nice to meet you, Ahmad!' }
        ]
      },
      'fusha': {
        otherRoleEnglish: 'New friend',
        lines: [
          { speaker: 'student', arabic: 'مرحبًا، اسمي سارة.', arabicTashkeel: 'مَرْحَبًا، اِسْمِي سارَة.', transliteration: 'marhaban, ismi Sara.', english: "Hello, my name is Sara." },
          { speaker: 'other', arabic: 'أهلًا بكِ يا سارة. أنا هند.', arabicTashkeel: 'أَهْلًا بِكِ يا سارَة. أَنا هِنْد.', transliteration: 'ahlan biki ya Sara. ana Hind.', english: "Hello Sara. I am Hind." },
          { speaker: 'student', arabic: 'أنا من كندا. من أين أنتِ؟', arabicTashkeel: 'أَنا مِنْ كَنَدا. مِنْ أَيْنَ أَنْتِ؟', transliteration: 'ana min Canada. min ayna anti?', english: "I am from Canada. Where are you from?" },
          { speaker: 'other', arabic: 'أنا من الأردن.', arabicTashkeel: 'أَنا مِنَ الْأُرْدُنّ.', transliteration: 'ana min al-Urdun.', english: "I am from Jordan." },
          { speaker: 'student', arabic: 'تشرفت بكِ يا هند!', arabicTashkeel: 'تَشَرَّفْتُ بِكِ يا هِنْد!', transliteration: 'tasharraftu biki ya Hind!', english: 'I am pleased to meet you, Hind!' }
        ]
      },
      'darija': {
        otherRoleEnglish: 'New friend',
        lines: [
          { speaker: 'student', arabic: 'سلام، سميتي سارة.', arabicTashkeel: 'سَلام، سْمِيتِي سارَة.', transliteration: 'salam, smiti Sara.', english: 'Hi, my name is Sara.' },
          { speaker: 'other', arabic: 'أهلا سارة، تشرفنا. أنا ياسمين.', arabicTashkeel: 'أَهْلا سارَة، تْشَرَّفْنا. أَنا ياسْمِين.', transliteration: 'ahlan Sara, tsharrafna. ana Yasmine.', english: "Hi Sara, nice to meet you. I'm Yasmine." },
          { speaker: 'student', arabic: 'أنا من كندا. ومنين نتي؟', arabicTashkeel: 'أَنا مَن كَنَدا. وَمْنِين نْتِي؟', transliteration: 'ana men Canada. w mnin nti?', english: "I'm from Canada. Where are you from?" },
          { speaker: 'other', arabic: 'أنا من المغرب، من الدار البيضاء.', arabicTashkeel: 'أَنا مَن الْمَغْرِب، مَن الدّار الْبَيْضاء.', transliteration: 'ana men lmghrib, men Dar l Bayda.', english: "I'm from Morocco, from Casablanca." },
          { speaker: 'student', arabic: 'تشرفنا بيكي ياسمين!', arabicTashkeel: 'تْشَرَّفْنا بِيكِي ياسْمِين!', transliteration: 'tsharrafna biki Yasmine!', english: 'Nice to meet you, Yasmine!' }
        ]
      }
    }
  },
  {
    id: 'greetings',
    title: 'Greetings & Goodbyes',
    emoji: '🤝',
    description: 'Say hello, ask how someone is, and say goodbye.',
    missions: ['Say hello', 'Ask how they are', 'Say goodbye'],
    level: 'beginner',
    dialogs: {
      'iraqi': {
        otherRoleEnglish: 'A friend',
        lines: [
          { speaker: 'student', arabic: 'هلا! شلونك؟', arabicTashkeel: 'هَلا! شْلُونَك؟', transliteration: 'hala! shloonak?', english: "Hi! How are you?" },
          { speaker: 'other', arabic: 'الحمد لله، زين. وإنت؟', arabicTashkeel: 'الْحَمْدُ لله، زَيْن. وَإِنْتَ؟', transliteration: 'il-7amdilla, zein. w-inta?', english: "Thank God, I'm good. And you?" },
          { speaker: 'student', arabic: 'آني هم زين، شكراً.', arabicTashkeel: 'آنِي هَمّ زَيْن، شُكْراً.', transliteration: 'aani hamm zein, shukran.', english: "I'm also good, thanks." },
          { speaker: 'other', arabic: 'يلا، مع السلامة! أشوفك باكر.', arabicTashkeel: 'يَلّا، مَعَ السَّلامَة! أَشُوفَك باكِر.', transliteration: 'yalla, ma3a is-salaama! ashoofak baachir.', english: "Okay, goodbye! See you tomorrow." }
        ]
      },
      'khaleeji': {
        otherRoleEnglish: 'A friend',
        lines: [
          { speaker: 'student', arabic: 'هلا! شلونك؟', arabicTashkeel: 'هَلا! شْلُونَك؟', transliteration: 'hala! shloonak?', english: "Hi! How are you?" },
          { speaker: 'other', arabic: 'بخير، الحمد لله. وإنت شلونك؟', arabicTashkeel: 'بِخَيْر، الْحَمْدُ لله. وَإِنْتَ شْلُونَك؟', transliteration: 'b-khair, il-7amdilla. w-inta shloonak?', english: "I'm well, thank God. And how are you?" },
          { speaker: 'student', arabic: 'أنا بعد زين، مشكور.', arabicTashkeel: 'أَنا بَعَد زَيْن، مَشْكُور.', transliteration: 'ana ba3ad zain, mashkoor.', english: "I'm also good, thanks." },
          { speaker: 'other', arabic: 'يلا، في أمان الله! أشوفك باكر.', arabicTashkeel: 'يَلّا، فِي أَمانِ الله! أَشُوفَك باكِر.', transliteration: 'yalla, fi amaan alla! ashoofak baachir.', english: "Okay, take care! See you tomorrow." }
        ]
      },
      'saudi': {
        otherRoleEnglish: 'A friend',
        lines: [
          { speaker: 'student', arabic: 'أهلين! كيفك؟', arabicTashkeel: 'أَهْلَيْن! كَيْفَك؟', transliteration: 'ahlain! kaifak?', english: "Hi! How are you?" },
          { speaker: 'other', arabic: 'الحمد لله، تمام. وإنت؟', arabicTashkeel: 'الْحَمْدُ لله، تَمام. وَإِنْتَ؟', transliteration: 'il-7amdulillah, tamaam. w-inta?', english: "Thank God, I'm fine. And you?" },
          { speaker: 'student', arabic: 'أنا كمان كويس، شكراً.', arabicTashkeel: 'أَنا كَمان كْوَيِّس، شُكْراً.', transliteration: 'ana kamaan kwayyis, shukran.', english: "I'm also good, thanks." },
          { speaker: 'other', arabic: 'يلا، مع السلامة! أشوفك بكرة.', arabicTashkeel: 'يَلّا، مَعَ السَّلامَة! أَشُوفَك بُكْرَة.', transliteration: 'yalla, ma3a is-salaama! ashoofak bukra.', english: "Okay, goodbye! See you tomorrow." }
        ]
      },
      'levantine': {
        otherRoleEnglish: 'A friend',
        lines: [
          { speaker: 'student', arabic: 'مرحبا! كيفك؟', arabicTashkeel: 'مَرْحَبا! كِيفَك؟', transliteration: 'marhaba! kifak?', english: 'Hi! How are you?' },
          { speaker: 'other', arabic: 'الحمد لله، منيح. وانت؟', arabicTashkeel: 'الْحَمْدُ لله، مْنِيح. وِانْتَ؟', transliteration: 'al-hamdulillah, mneeh. winta?', english: "Thank God, I'm good. And you?" },
          { speaker: 'student', arabic: 'أنا كمان منيح، شكرا.', arabicTashkeel: 'أَنا كَمان مْنِيح، شُكْرا.', transliteration: 'ana kaman mneeh, shukran.', english: "I'm also good, thanks." },
          { speaker: 'other', arabic: 'يلا، باي! بشوفك بكرا.', arabicTashkeel: 'يَلّا، باي! بْشُوفَك بُكْرا.', transliteration: 'yalla, bye! bshufak bukra.', english: 'Okay, bye! See you tomorrow.' }
        ]
      },
      'egyptian-arabic': {
        otherRoleEnglish: 'A friend',
        lines: [
          { speaker: 'student', arabic: 'أهلاً! إزيك؟', arabicTashkeel: 'أَهْلاً! إِزَّيَّك؟', transliteration: 'ahlan! izzayyak?', english: 'Hi! How are you?' },
          { speaker: 'other', arabic: 'الحمد لله، كويس. وانت؟', arabicTashkeel: 'الْحَمْدُ لله، كْوَيِّس. وِانْتَ؟', transliteration: 'al-hamdulillah, kwayyis. winta?', english: "Thank God, I'm good. And you?" },
          { speaker: 'student', arabic: 'أنا كمان كويس، شكراً.', arabicTashkeel: 'أَنا كَمان كْوَيِّس، شُكْراً.', transliteration: 'ana kaman kwayyis, shukran.', english: "I'm also good, thanks." },
          { speaker: 'other', arabic: 'تمام، مع السلامة!', arabicTashkeel: 'تَمام، مَعَ السَّلامَة!', transliteration: 'tamam, ma3a as-salama!', english: 'Okay, goodbye!' }
        ]
      },
      'fusha': {
        otherRoleEnglish: 'A friend',
        lines: [
          { speaker: 'student', arabic: 'السلام عليكم. كيف حالك؟', arabicTashkeel: 'السَّلامُ عَلَيْكُم. كَيْفَ حالُك؟', transliteration: 'as-salamu alaykum. kayfa haluk?', english: 'Peace be upon you. How are you?' },
          { speaker: 'other', arabic: 'وعليكم السلام. أنا بخير، الحمد لله.', arabicTashkeel: 'وَعَلَيْكُمُ السَّلام. أَنا بِخَيْر، الْحَمْدُ لله.', transliteration: 'wa alaykum as-salam. ana bikhair, al-hamdulillah.', english: "And upon you peace. I am well, thanks be to God." },
          { speaker: 'student', arabic: 'الحمد لله. تشرفنا.', arabicTashkeel: 'الْحَمْدُ لله. تَشَرَّفْنا.', transliteration: 'al-hamdulillah. tasharrafna.', english: 'Thanks be to God. Nice to meet you.' },
          { speaker: 'other', arabic: 'مع السلامة.', arabicTashkeel: 'مَعَ السَّلامَة.', transliteration: 'ma3a as-salama.', english: 'Goodbye.' }
        ]
      }
    }
  },
  {
    id: 'ordering-coffee',
    title: 'Ordering at a Café',
    emoji: '☕',
    description: 'Order coffee or tea and pay the bill.',
    missions: ['Order a drink', 'Ask how much it costs', 'Say thank you'],
    level: 'beginner',
    dialogs: {
      'iraqi': {
        otherRoleEnglish: 'Café server',
        lines: [
          { speaker: 'other', arabic: 'هلا بيك، شتشرب؟', arabicTashkeel: 'هَلا بِيك، شْتِشْرَب؟', transliteration: 'hala beek, shtishrab?', english: "Welcome, what would you like to drink?" },
          { speaker: 'student', arabic: 'أريد قهوة رجاءً.', arabicTashkeel: 'أَرِيد قَهْوَة رَجاءً.', transliteration: 'areed gahwa rajaa2an.', english: "I want a coffee, please." },
          { speaker: 'other', arabic: 'ويا شكر؟', arabicTashkeel: 'وِيّا شَكَر؟', transliteration: 'wiyya shakar?', english: "With sugar?" },
          { speaker: 'student', arabic: 'شوية شكر، شكراً.', arabicTashkeel: 'شْوَيَّة شَكَر، شُكْراً.', transliteration: 'shwayya shakar, shukran.', english: "A little sugar, thanks." },
          { speaker: 'other', arabic: 'تريد شي لاخ؟', arabicTashkeel: 'تْرِيد شِي لاخ؟', transliteration: 'treed shi laakh?', english: "Do you want anything else?" },
          { speaker: 'student', arabic: 'لا، بس هيجي. شكراً!', arabicTashkeel: 'لا، بَسّ هِيجِي. شُكْراً!', transliteration: 'la, bass heechi. shukran!', english: "No, that's it. Thanks!" }
        ]
      },
      'khaleeji': {
        otherRoleEnglish: 'Café server',
        lines: [
          { speaker: 'other', arabic: 'حياك الله، شو تبي تشرب؟', arabicTashkeel: 'حَيّاكَ الله، شُو تَبِي تِشْرَب؟', transliteration: '7ayyaak alla, shu tabi tishrab?', english: "Welcome, what would you like to drink?" },
          { speaker: 'student', arabic: 'أبي قهوة لو سمحت.', arabicTashkeel: 'أَبِي قَهْوَة لَو سَمَحْت.', transliteration: 'abi gahwa law sama7t.', english: "I want a coffee, please." },
          { speaker: 'other', arabic: 'مع سكر؟', arabicTashkeel: 'مَعَ سُكَّر؟', transliteration: 'ma3a sukkar?', english: "With sugar?" },
          { speaker: 'student', arabic: 'شوي سكر، مشكور.', arabicTashkeel: 'شْوَيّ سُكَّر، مَشْكُور.', transliteration: 'shway sukkar, mashkoor.', english: "A little sugar, thanks." },
          { speaker: 'other', arabic: 'تبي شي ثاني؟', arabicTashkeel: 'تَبِي شَيّ ثانِي؟', transliteration: 'tabi shay thaani?', english: "Do you want anything else?" },
          { speaker: 'student', arabic: 'لا، بس جذي. مشكور!', arabicTashkeel: 'لا، بَسّ جِذِي. مَشْكُور!', transliteration: 'la, bas chidhi. mashkoor!', english: "No, that's it. Thanks!" }
        ]
      },
      'saudi': {
        otherRoleEnglish: 'Café server',
        lines: [
          { speaker: 'other', arabic: 'حياك الله، إيش تبغى تشرب؟', arabicTashkeel: 'حَيّاكَ الله، إِيش تِبْغَى تِشْرَب؟', transliteration: '7ayyaak allah, eesh tibgha tishrab?', english: "Welcome, what would you like to drink?" },
          { speaker: 'student', arabic: 'أبغى قهوة لو سمحت.', arabicTashkeel: 'أَبْغَى قَهْوَة لَو سَمَحْت.', transliteration: 'abgha gahwa law sama7t.', english: "I want a coffee, please." },
          { speaker: 'other', arabic: 'بسكر؟', arabicTashkeel: 'بِسُكَّر؟', transliteration: 'b-sukkar?', english: "With sugar?" },
          { speaker: 'student', arabic: 'شوية سكر، شكراً.', arabicTashkeel: 'شْوَيَّة سُكَّر، شُكْراً.', transliteration: 'shwayya sukkar, shukran.', english: "A little sugar, thanks." },
          { speaker: 'other', arabic: 'تبغى شي تاني؟', arabicTashkeel: 'تِبْغَى شَيّ تانِي؟', transliteration: 'tibgha shay taani?', english: "Do you want anything else?" },
          { speaker: 'student', arabic: 'لا، بس كدا. شكراً!', arabicTashkeel: 'لا، بَسّ كِدا. شُكْراً!', transliteration: 'la, bas kida. shukran!', english: "No, that's it. Thanks!" }
        ]
      },
      'levantine': {
        otherRoleEnglish: 'Café server',
        lines: [
          { speaker: 'other', arabic: 'أهلين، شو بتحب تشرب؟', arabicTashkeel: 'أَهْلَيْن، شُو بِتْحِبّ تِشْرَب؟', transliteration: 'ahlein, shu bithibb tishrab?', english: 'Hi, what would you like to drink?' },
          { speaker: 'student', arabic: 'بدي قهوة من فضلك.', arabicTashkeel: 'بِدِّي قَهْوِة مِن فَضْلَك.', transliteration: 'biddi ahweh min fadlak.', english: "I'd like a coffee, please." },
          { speaker: 'other', arabic: 'مع سكر؟', arabicTashkeel: 'مَع سُكَّر؟', transliteration: 'ma3 sukkar?', english: 'With sugar?' },
          { speaker: 'student', arabic: 'بدون سكر، شكراً.', arabicTashkeel: 'بِدُون سُكَّر، شُكْراً.', transliteration: 'bidoon sukkar, shukran.', english: 'No sugar, thanks.' },
          { speaker: 'other', arabic: 'بدك شي تاني؟', arabicTashkeel: 'بَدَّك شِي تانِي؟', transliteration: 'baddak shi tani?', english: 'Do you want anything else?' },
          { speaker: 'student', arabic: 'لا، بس هيك. شكراً كتير!', arabicTashkeel: 'لا، بَسّ هَيْك. شُكْراً كْتِير!', transliteration: 'la, bass heik. shukran kteer!', english: "No, that's all. Thanks a lot!" }
        ]
      },
      'egyptian-arabic': {
        otherRoleEnglish: 'Café server',
        lines: [
          { speaker: 'other', arabic: 'اتفضل، تحب تشرب إيه؟', arabicTashkeel: 'اِتْفَضَّل، تِحِبّ تِشْرَب إِيه؟', transliteration: 'itfaddal, tihibb tishrab eih?', english: 'Welcome, what would you like to drink?' },
          { speaker: 'student', arabic: 'عايز قهوة من فضلك.', arabicTashkeel: 'عايِز قَهْوَة مِن فَضْلَك.', transliteration: '3ayiz ahwa min fadlak.', english: 'I want a coffee, please.' },
          { speaker: 'other', arabic: 'سكر؟', arabicTashkeel: 'سُكَّر؟', transliteration: 'sukkar?', english: 'Sugar?' },
          { speaker: 'student', arabic: 'سكر قليل، شكراً.', arabicTashkeel: 'سُكَّر قَلِيل، شُكْراً.', transliteration: 'sukkar 2alil, shukran.', english: 'A little sugar, thanks.' },
          { speaker: 'other', arabic: 'عايز حاجة تانية؟', arabicTashkeel: 'عايِز حاجَة تانْيَة؟', transliteration: '3ayiz haga tanya?', english: 'Do you want anything else?' },
          { speaker: 'student', arabic: 'لا، كده تمام. شكراً!', arabicTashkeel: 'لا، كِدَه تَمام. شُكْراً!', transliteration: 'la, kida tamam. shukran!', english: "No, that's it. Thanks!" }
        ]
      },
      'fusha': {
        otherRoleEnglish: 'Café server',
        lines: [
          { speaker: 'other', arabic: 'مرحبًا، ماذا تودّ أن تشرب؟', arabicTashkeel: 'مَرْحَبًا، ماذا تَوَدُّ أَنْ تَشْرَب؟', transliteration: 'marhaban, matha tawadd an tashrab?', english: 'Hello, what would you like to drink?' },
          { speaker: 'student', arabic: 'أريد قهوة من فضلك.', arabicTashkeel: 'أُرِيدُ قَهْوَة مِنْ فَضْلِك.', transliteration: 'ureed qahwa min fadlik.', english: 'I would like a coffee, please.' },
          { speaker: 'other', arabic: 'مع السكر؟', arabicTashkeel: 'مَعَ السُّكَّر؟', transliteration: 'ma3a as-sukkar?', english: 'With sugar?' },
          { speaker: 'student', arabic: 'بدون سكر، شكرًا لك.', arabicTashkeel: 'بِدُونِ سُكَّر، شُكْرًا لَك.', transliteration: 'bidoon sukkar, shukran lak.', english: 'Without sugar, thank you.' },
          { speaker: 'other', arabic: 'هل تريد شيئًا آخر؟', arabicTashkeel: 'هَلْ تُرِيدُ شَيْئًا آخَر؟', transliteration: 'hal tureed shay2an akhar?', english: 'Would you like anything else?' },
          { speaker: 'student', arabic: 'لا، هذا كل شيء. شكرًا جزيلًا!', arabicTashkeel: 'لا، هٰذا كُلُّ شَيْء. شُكْرًا جَزِيلًا!', transliteration: 'la, hatha kull shay2. shukran jazeelan!', english: "No, that's everything. Thank you very much!" }
        ]
      },
      // Darija drafted from general Moroccan patterns; needs a native-speaker check.
      'darija': {
        otherRoleEnglish: 'Café server',
        lines: [
          { speaker: 'other', arabic: 'مرحبا، أش بغيتي تشرب؟', arabicTashkeel: 'مَرْحَبا، أَش بْغِيتِي تْشْرَب؟', transliteration: 'marhba, ash bghiti tsherb?', english: 'Welcome, what would you like to drink?' },
          { speaker: 'student', arabic: 'بغيت قهوة عافاك.', arabicTashkeel: 'بْغِيت قَهْوَة عافاك.', transliteration: 'bghit qahwa 3afak.', english: "I'd like a coffee, please." },
          { speaker: 'other', arabic: 'بالسكر؟', arabicTashkeel: 'بِالسُّكَّر؟', transliteration: 'b-ssukkar?', english: 'With sugar?' },
          { speaker: 'student', arabic: 'بلا سكر، شكرا.', arabicTashkeel: 'بْلا سُكَّر، شُكْرا.', transliteration: 'bla sukkar, shukran.', english: 'No sugar, thanks.' },
          { speaker: 'other', arabic: 'بغيتي شي حاجة أخرى؟', arabicTashkeel: 'بْغِيتِي شِي حاجَة أُخْرَى؟', transliteration: 'bghiti shi haja khra?', english: 'Do you want anything else?' },
          { speaker: 'student', arabic: 'لا، هادشي هو. شكرا بزاف!', arabicTashkeel: 'لا، هادْشِي هُوَ. شُكْرا بْزّاف!', transliteration: 'la, hadshi huwa. shukran bzaf!', english: "No, that's it. Thanks a lot!" }
        ]
      }
    }
  },
  {
    id: 'asking-directions',
    title: 'Asking for Directions',
    emoji: '🗺️',
    description: 'Ask how to get somewhere on the street.',
    missions: ['Ask where a place is', 'Ask if it is near or far', 'Thank them for the help'],
    level: 'beginner',
    dialogs: {
      'iraqi': {
        otherRoleEnglish: 'Passerby',
        lines: [
          { speaker: 'student', arabic: 'لو سمحت، وين المتحف؟', arabicTashkeel: 'لَو سِمَحِت، وَيْن الْمَتْحَف؟', transliteration: 'law sima7it, wein il-mat7af?', english: "Excuse me, where is the museum?" },
          { speaker: 'other', arabic: 'سيدا، وبعدين لف يسار.', arabicTashkeel: 'سِيدا، وَبَعْدَيْن لِفّ يِسار.', transliteration: 'seeda, w-ba3dein liff yisaar.', english: "Straight ahead, then left." },
          { speaker: 'student', arabic: 'بعيد من هنا؟', arabicTashkeel: 'بَعِيد مِن هْنا؟', transliteration: 'ba3eed min hna?', english: "Is it far from here?" },
          { speaker: 'other', arabic: 'لا، قريب. عشر دقايق.', arabicTashkeel: 'لا، قَرِيب. عَشِر دَقايِق.', transliteration: 'la, gareeb. 3ashir dagaayig.', english: "No, it's close. Ten minutes." }
        ]
      },
      'khaleeji': {
        otherRoleEnglish: 'Passerby',
        lines: [
          { speaker: 'student', arabic: 'لو سمحت، وين المتحف؟', arabicTashkeel: 'لَو سَمَحْت، وَيْن الْمَتْحَف؟', transliteration: 'law sama7t, wain il-mat7af?', english: "Excuse me, where is the museum?" },
          { speaker: 'other', arabic: 'سيده، وبعدين لف يسار.', arabicTashkeel: 'سِيدَه، وَبَعْدَيْن لِفّ يِسار.', transliteration: 'seeda, w-ba3dain liff yisaar.', english: "Straight ahead, then left." },
          { speaker: 'student', arabic: 'بعيد عن هني؟', arabicTashkeel: 'بَعِيد عَن هْنِي؟', transliteration: 'ba3eed 3an hni?', english: "Is it far from here?" },
          { speaker: 'other', arabic: 'لا، قريب. عشر دقايق.', arabicTashkeel: 'لا، قَرِيب. عَشَر دَقايِق.', transliteration: 'la, gareeb. 3ashar dagaayig.', english: "No, it's close. Ten minutes." }
        ]
      },
      'saudi': {
        otherRoleEnglish: 'Passerby',
        lines: [
          { speaker: 'student', arabic: 'لو سمحت، فين المتحف؟', arabicTashkeel: 'لَو سَمَحْت، فِين الْمَتْحَف؟', transliteration: 'law sama7t, feen il-mat7af?', english: "Excuse me, where is the museum?" },
          { speaker: 'other', arabic: 'دغري، وبعدين لف يسار.', arabicTashkeel: 'دُغْرِي، وَبَعْدَيْن لِفّ يَسار.', transliteration: 'dughri, w-ba3dain liff yasaar.', english: "Straight ahead, then left." },
          { speaker: 'student', arabic: 'بعيد من هنا؟', arabicTashkeel: 'بَعِيد مِن هِنا؟', transliteration: 'ba3eed min hina?', english: "Is it far from here?" },
          { speaker: 'other', arabic: 'لا، قريب. عشر دقايق.', arabicTashkeel: 'لا، قَرِيب. عَشَر دَقايِق.', transliteration: 'la, gareeb. 3ashar dagaayig.', english: "No, it's close. Ten minutes." }
        ]
      },
      'levantine': {
        otherRoleEnglish: 'Passerby',
        lines: [
          { speaker: 'student', arabic: 'عفواً، وين المتحف؟', arabicTashkeel: 'عَفْواً، وَيْن الْمَتْحَف؟', transliteration: '3afwan, wein al-mathaf?', english: 'Excuse me, where is the museum?' },
          { speaker: 'other', arabic: 'دغري، وبعدين لف يمين.', arabicTashkeel: 'دُغْرِي، وَبَعْدَيْن لِفّ يَمِين.', transliteration: 'dughri, w-ba3dein liff yameen.', english: 'Straight ahead, then turn right.' },
          { speaker: 'student', arabic: 'بعيد عن هون؟', arabicTashkeel: 'بْعِيد عَن هَوْن؟', transliteration: 'b3eed 3an hon?', english: 'Is it far from here?' },
          { speaker: 'other', arabic: 'لا، قريب. خمس دقايق مشي.', arabicTashkeel: 'لا، قَرِيب. خَمِس دَقايِق مَشِي.', transliteration: 'la, areeb. khamis daqayiq mashi.', english: "No, it's close. Five minutes walking." }
        ]
      },
      'egyptian-arabic': {
        otherRoleEnglish: 'Passerby',
        lines: [
          { speaker: 'student', arabic: 'لو سمحت، فين المتحف؟', arabicTashkeel: 'لَوْ سَمَحْت، فِين الْمَتْحَف؟', transliteration: 'law samaht, fein al-mathaf?', english: 'Excuse me, where is the museum?' },
          { speaker: 'other', arabic: 'على طول، وبعدين شمال.', arabicTashkeel: 'عَلَى طُول، وِبَعْدِين شِمال.', transliteration: '3ala tool, w-ba3dein shimal.', english: 'Straight ahead, then left.' },
          { speaker: 'student', arabic: 'بعيد من هنا؟', arabicTashkeel: 'بِعِيد مِن هِنا؟', transliteration: 'b3eed min hena?', english: 'Is it far from here?' },
          { speaker: 'other', arabic: 'لأ، قريب. عشر دقايق.', arabicTashkeel: 'لَأ، قُرَيِّب. عَشَر دَقايِق.', transliteration: 'la2, urayyib. 3ashar daqayi2.', english: "No, it's close. Ten minutes." }
        ]
      },
      'fusha': {
        otherRoleEnglish: 'Passerby',
        lines: [
          { speaker: 'student', arabic: 'عفوًا، أين المتحف؟', arabicTashkeel: 'عَفْوًا، أَيْنَ الْمُتْحَف؟', transliteration: '3afwan, ayna al-math.haf?', english: 'Excuse me, where is the museum?' },
          { speaker: 'other', arabic: 'إلى الأمام مباشرة ثم انعطف يمينًا.', arabicTashkeel: 'إِلَى الْأَمامِ مُباشَرَةً ثُمَّ انْعَطِفْ يَمِينًا.', transliteration: 'ila al-amam mubasharatan thumma in3atif yameenan.', english: 'Straight ahead, then turn right.' },
          { speaker: 'student', arabic: 'هل هو بعيد من هنا؟', arabicTashkeel: 'هَلْ هُوَ بَعِيدٌ مِنْ هُنا؟', transliteration: 'hal huwa ba3eed min huna?', english: 'Is it far from here?' },
          { speaker: 'other', arabic: 'لا، قريب. حوالي عشر دقائق.', arabicTashkeel: 'لا، قَرِيب. حَوالَيْ عَشْرِ دَقائِق.', transliteration: 'la, qareeb. hawali 3ashr daqa2iq.', english: "No, it's close. About ten minutes." }
        ]
      }
    }
  },
  {
    id: 'ordering-taxi',
    title: 'Ordering a Taxi',
    emoji: '🚖',
    description: 'Tell the driver where to go and ask the price.',
    missions: ['Say where you want to go', 'Ask how much the ride costs', 'Agree on a price or ask for a lower one'],
    level: 'beginner',
    dialogs: {
      'iraqi': {
        otherRoleEnglish: 'Taxi driver',
        lines: [
          { speaker: 'student', arabic: 'لو سمحت، آني رايح للمطار.', arabicTashkeel: 'لَو سِمَحِت، آنِي رايِح لِلْمَطار.', transliteration: 'law sima7it, aani raayi7 lil-mataar.', english: "Excuse me, I'm going to the airport." },
          { speaker: 'other', arabic: 'اصعد. الأجرة خمسطعش ألف دينار.', arabicTashkeel: 'اِصْعَد. الْأُجْرَة خَمُسْطَعَش أَلْف دِينار.', transliteration: 'is3ad. il-ujra khamusta3ash alf deenaar.', english: "Get in. The fare is fifteen thousand dinars." },
          { speaker: 'student', arabic: 'شكد ياخذ الطريق؟', arabicTashkeel: 'شْكَدّ ياخُذ الطَّرِيق؟', transliteration: 'shgadd yaakhudh it-tareeg?', english: "How long does the trip take?" },
          { speaker: 'other', arabic: 'تقريباً نص ساعة.', arabicTashkeel: 'تَقْرِيباً نُصّ ساعَة.', transliteration: 'tagreeban nuss saa3a.', english: "About half an hour." }
        ]
      },
      'khaleeji': {
        otherRoleEnglish: 'Taxi driver',
        lines: [
          { speaker: 'student', arabic: 'لو سمحت، أنا رايح المطار.', arabicTashkeel: 'لَو سَمَحْت، أَنا رايِح الْمَطار.', transliteration: 'law sama7t, ana raayi7 il-mataar.', english: "Excuse me, I'm going to the airport." },
          { speaker: 'other', arabic: 'اركب. الأجرة سبعين درهم.', arabicTashkeel: 'اِرْكَب. الْأُجْرَة سَبْعِين دِرْهَم.', transliteration: 'irkab. il-ujra sab3een dirham.', english: "Get in. The fare is seventy dirhams." },
          { speaker: 'student', arabic: 'كم ياخذ المشوار؟', arabicTashkeel: 'كَم ياخِذ الْمِشْوار؟', transliteration: 'cham yaakhidh il-mishwaar?', english: "How long does the trip take?" },
          { speaker: 'other', arabic: 'تقريباً أربعين دقيقة.', arabicTashkeel: 'تَقْرِيباً أَرْبَعِين دَقِيقَة.', transliteration: 'tagreeban arba3een dageega.', english: "About forty minutes." }
        ]
      },
      'saudi': {
        otherRoleEnglish: 'Taxi driver',
        lines: [
          { speaker: 'student', arabic: 'لو سمحت، أبغى أروح المطار.', arabicTashkeel: 'لَو سَمَحْت، أَبْغَى أَرُوح الْمَطار.', transliteration: 'law sama7t, abgha arooh il-mataar.', english: "Excuse me, I want to go to the airport." },
          { speaker: 'other', arabic: 'اركب. المشوار بستين ريال.', arabicTashkeel: 'اِرْكَب. الْمِشْوار بِسِتِّين رِيال.', transliteration: 'irkab. il-mishwaar b-sitteen riyaal.', english: "Get in. The trip is sixty riyals." },
          { speaker: 'student', arabic: 'كم ياخد المشوار؟', arabicTashkeel: 'كَم ياخُد الْمِشْوار؟', transliteration: 'kam yaakhud il-mishwaar?', english: "How long does the trip take?" },
          { speaker: 'other', arabic: 'تقريباً أربعين دقيقة، حسب الزحمة.', arabicTashkeel: 'تَقْرِيباً أَرْبَعِين دَقِيقَة، حَسَب الزَّحْمَة.', transliteration: 'tagreeban arba3een dageega, 7asab iz-za7ma.', english: "About forty minutes, depending on traffic." }
        ]
      },
      'levantine': {
        otherRoleEnglish: 'Taxi driver',
        lines: [
          { speaker: 'student', arabic: 'مرحبا، بدي أروح ع المطار.', arabicTashkeel: 'مَرْحَبا، بِدِّي أَرُوح عَ الْمَطار.', transliteration: 'marhaba, biddi aruh 3al-mataar.', english: 'Hi, I want to go to the airport.' },
          { speaker: 'other', arabic: 'تفضل. الأجرة عشرين دولار.', arabicTashkeel: 'تْفَضَّل. الْأُجْرَة عِشْرِين دُولار.', transliteration: 'tfaddal. al-ujra 3ishreen dolar.', english: 'Get in. The fare is twenty dollars.' },
          { speaker: 'student', arabic: 'كم بياخد الطريق؟', arabicTashkeel: 'كَم بْياخُد الطَّرِيق؟', transliteration: 'kam byakhud at-tareeq?', english: 'How long does the trip take?' },
          { speaker: 'other', arabic: 'حوالي نص ساعة.', arabicTashkeel: 'حَوالِي نُصّ ساعَة.', transliteration: 'hawali nuss sa3a.', english: 'About half an hour.' }
        ]
      },
      'egyptian-arabic': {
        otherRoleEnglish: 'Taxi driver',
        lines: [
          { speaker: 'student', arabic: 'لو سمحت، أنا رايح المطار.', arabicTashkeel: 'لَوْ سَمَحْت، أَنا رايِح الْمَطار.', transliteration: 'law samaht, ana rayih al-mataar.', english: 'Excuse me, I am going to the airport.' },
          { speaker: 'other', arabic: 'اتفضل. الأجرة مية جنيه.', arabicTashkeel: 'اِتْفَضَّل. الْأُجْرَة مِيِّة جِنِيه.', transliteration: 'itfaddal. al-ugra meet ginih.', english: 'Get in. The fare is one hundred pounds.' },
          { speaker: 'student', arabic: 'الطريق بياخد قد إيه؟', arabicTashkeel: 'الطَّرِيق بِياخُد قَدّ إِيه؟', transliteration: 'at-taree2 byakhud add eih?', english: 'How long does the trip take?' },
          { speaker: 'other', arabic: 'حوالي تلت ساعة.', arabicTashkeel: 'حَوالِي تِلْت ساعَة.', transliteration: 'hawali tilt sa3a.', english: 'About forty minutes.' }
        ]
      },
      'fusha': {
        otherRoleEnglish: 'Taxi driver',
        lines: [
          { speaker: 'student', arabic: 'مرحبًا، أريد الذهاب إلى المطار.', arabicTashkeel: 'مَرْحَبًا، أُرِيدُ الذَّهابَ إِلَى الْمَطار.', transliteration: 'marhaban, ureed adh-dhahab ila al-mataar.', english: 'Hello, I would like to go to the airport.' },
          { speaker: 'other', arabic: 'تفضل. الأجرة عشرون دولارًا.', arabicTashkeel: 'تَفَضَّل. الْأُجْرَة عِشْرُونَ دُولارًا.', transliteration: 'tafaddal. al-ujra 3ishroon doolaran.', english: 'Please get in. The fare is twenty dollars.' },
          { speaker: 'student', arabic: 'كم تستغرق الرحلة؟', arabicTashkeel: 'كَمْ تَسْتَغْرِقُ الرِّحْلَة؟', transliteration: 'kam tastaghriq ar-rihla?', english: 'How long does the trip take?' },
          { speaker: 'other', arabic: 'حوالي نصف ساعة.', arabicTashkeel: 'حَوالَيْ نِصْفِ ساعَة.', transliteration: 'hawali nisf sa3a.', english: 'About half an hour.' }
        ]
      }
    }
  },
  {
    id: 'asking-price',
    title: 'Asking About Prices',
    emoji: '💰',
    description: 'Ask how much something costs at a shop.',
    missions: ['Ask how much something costs', 'Say if it is too expensive', 'Say you will take it'],
    level: 'beginner',
    dialogs: {
      'iraqi': {
        otherRoleEnglish: 'Shopkeeper',
        lines: [
          { speaker: 'student', arabic: 'بيش هاذا؟', arabicTashkeel: 'بِيش هاذا؟', transliteration: 'beesh haadha?', english: "How much is this?" },
          { speaker: 'other', arabic: 'بخمسة وعشرين ألف.', arabicTashkeel: 'بِخَمْسَة وْعِشْرِين أَلْف.', transliteration: 'b-khamsa w-3ishreen alf.', english: "Twenty-five thousand." },
          { speaker: 'student', arabic: 'شوية غالي. يرخص؟', arabicTashkeel: 'شْوَيَّة غالِي. يِرْخَص؟', transliteration: 'shwayya ghaali. yirkhas?', english: "A bit expensive. Can it be less?" },
          { speaker: 'other', arabic: 'عشرين ألف، آخر كلام.', arabicTashkeel: 'عِشْرِين أَلْف، آخِر كَلام.', transliteration: '3ishreen alf, aakhir kalaam.', english: "Twenty thousand, final word." }
        ]
      },
      'khaleeji': {
        otherRoleEnglish: 'Shopkeeper',
        lines: [
          { speaker: 'student', arabic: 'بكم هاذا؟', arabicTashkeel: 'بِكَم هاذا؟', transliteration: 'bikam haadha?', english: "How much is this?" },
          { speaker: 'other', arabic: 'بخمسين درهم.', arabicTashkeel: 'بِخَمْسِين دِرْهَم.', transliteration: 'b-khamseen dirham.', english: "Fifty dirhams." },
          { speaker: 'student', arabic: 'شوي غالي. في خصم؟', arabicTashkeel: 'شْوَيّ غالِي. فِي خَصْم؟', transliteration: 'shway ghaali. fi khasm?', english: "A bit expensive. Is there a discount?" },
          { speaker: 'other', arabic: 'أربعين، آخر سعر.', arabicTashkeel: 'أَرْبَعِين، آخِر سِعْر.', transliteration: 'arba3een, aakhir si3r.', english: "Forty, final price." }
        ]
      },
      'saudi': {
        otherRoleEnglish: 'Shopkeeper',
        lines: [
          { speaker: 'student', arabic: 'بكم دا؟', arabicTashkeel: 'بِكَم دا؟', transliteration: 'bikam da?', english: "How much is this?" },
          { speaker: 'other', arabic: 'بخمسين ريال.', arabicTashkeel: 'بِخَمْسِين رِيال.', transliteration: 'b-khamseen riyaal.', english: "Fifty riyals." },
          { speaker: 'student', arabic: 'غالي شوية. ينفع أقل؟', arabicTashkeel: 'غالِي شْوَيَّة. يِنْفَع أَقَلّ؟', transliteration: 'ghaali shwayya. yinfa3 agall?', english: "A bit expensive. Can it be less?" },
          { speaker: 'other', arabic: 'أربعين، آخر كلام.', arabicTashkeel: 'أَرْبَعِين، آخِر كَلام.', transliteration: 'arba3een, aakhir kalaam.', english: "Forty, final word." }
        ]
      },
      'levantine': {
        otherRoleEnglish: 'Shopkeeper',
        lines: [
          { speaker: 'student', arabic: 'قديش هاد؟', arabicTashkeel: 'قَدَّيْش هاد؟', transliteration: 'addeesh had?', english: 'How much is this?' },
          { speaker: 'other', arabic: 'بعشر دولار.', arabicTashkeel: 'بْعَشَر دُولار.', transliteration: 'b3ashar dolar.', english: 'Ten dollars.' },
          { speaker: 'student', arabic: 'غالي شوي. ممكن أقل؟', arabicTashkeel: 'غالِي شْوَيّ. مُمْكِن أَقَلّ؟', transliteration: 'ghali shway. mumkin a2all?', english: "It's a bit expensive. Can it be less?" },
          { speaker: 'other', arabic: 'تمانية، آخر سعر.', arabicTashkeel: 'تْمانْيِة، آخِر سِعِر.', transliteration: 'tmaneh, akhir si3r.', english: 'Eight, final price.' }
        ]
      },
      'egyptian-arabic': {
        otherRoleEnglish: 'Shopkeeper',
        lines: [
          { speaker: 'student', arabic: 'بكام ده؟', arabicTashkeel: 'بِكام دَه؟', transliteration: 'bikam da?', english: 'How much is this?' },
          { speaker: 'other', arabic: 'بخمسين جنيه.', arabicTashkeel: 'بِخَمْسِين جِنِيه.', transliteration: 'bikhamseen ginih.', english: 'Fifty pounds.' },
          { speaker: 'student', arabic: 'غالي شوية. ممكن أقل؟', arabicTashkeel: 'غالِي شْوَيَّة. مُمْكِن أَقَلّ؟', transliteration: 'ghali shwayya. mumkin a2all?', english: "It's a bit expensive. Can it be less?" },
          { speaker: 'other', arabic: 'أربعين، آخر كلام.', arabicTashkeel: 'أَرْبِعِين، آخِر كَلام.', transliteration: 'arba3een, akhir kalam.', english: 'Forty, final word.' }
        ]
      },
      'fusha': {
        otherRoleEnglish: 'Shopkeeper',
        lines: [
          { speaker: 'student', arabic: 'كم ثمن هذا؟', arabicTashkeel: 'كَمْ ثَمَنُ هٰذا؟', transliteration: 'kam thaman hadha?', english: 'How much does this cost?' },
          { speaker: 'other', arabic: 'بعشرة دولارات.', arabicTashkeel: 'بِعَشَرَةِ دُولارات.', transliteration: 'bi3ashrat doolaraat.', english: 'Ten dollars.' },
          { speaker: 'student', arabic: 'غالٍ قليلًا. هل يمكن أن يكون أقل؟', arabicTashkeel: 'غالٍ قَلِيلًا. هَلْ يُمْكِنُ أَنْ يَكُونَ أَقَلّ؟', transliteration: 'ghaalin qaleelan. hal yumkin an yakoon aqall?', english: 'A bit expensive. Could it be less?' },
          { speaker: 'other', arabic: 'ثمانية، السعر النهائي.', arabicTashkeel: 'ثَمانِيَة، السِّعْرُ النِّهائِيّ.', transliteration: 'thamaaniya, as-si3r an-niha2i.', english: 'Eight, final price.' }
        ]
      }
    }
  },
  {
    id: 'asking-for-help',
    title: 'Asking for Help',
    emoji: '🆘',
    description: "Say you don't understand and ask for help.",
    missions: ["Say you don't understand", 'Ask them to repeat or speak slowly', 'Ask for help with something'],
    level: 'beginner',
    dialogs: {
      'iraqi': {
        otherRoleEnglish: 'A helpful local',
        lines: [
          { speaker: 'student', arabic: 'لو سمحت، تكدر تساعدني؟', arabicTashkeel: 'لَو سِمَحِت، تِكْدَر تْساعِدْنِي؟', transliteration: 'law sima7it, tigdar tsaa3idni?', english: "Excuse me, can you help me?" },
          { speaker: 'other', arabic: 'أكيد، شتحتاج؟', arabicTashkeel: 'أَكِيد، شْتِحْتاج؟', transliteration: 'akeed, shti7taaj?', english: "Sure, what do you need?" },
          { speaker: 'student', arabic: 'ضعت. ما أفتهم زين.', arabicTashkeel: 'ضِعِت. ما أَفْتِهِم زَيْن.', transliteration: 'dhi3it. ma aftihim zein.', english: "I'm lost. I don't understand well." },
          { speaker: 'other', arabic: 'لا تخاف، أساعدك.', arabicTashkeel: 'لا تْخاف، أَساعْدَك.', transliteration: 'la tkhaaf, asaa3dak.', english: "Don't worry, I'll help you." }
        ]
      },
      'khaleeji': {
        otherRoleEnglish: 'A helpful local',
        lines: [
          { speaker: 'student', arabic: 'لو سمحت، تقدر تساعدني؟', arabicTashkeel: 'لَو سَمَحْت، تِقْدَر تْساعِدْنِي؟', transliteration: 'law sama7t, tigdar tsaa3idni?', english: "Excuse me, can you help me?" },
          { speaker: 'other', arabic: 'أكيد، شو تحتاج؟', arabicTashkeel: 'أَكِيد، شُو تِحْتاج؟', transliteration: 'akeed, shu ti7taaj?', english: "Sure, what do you need?" },
          { speaker: 'student', arabic: 'ضعت. ما أفهم زين.', arabicTashkeel: 'ضِعْت. ما أَفْهَم زَيْن.', transliteration: 'dhi3t. ma afham zain.', english: "I'm lost. I don't understand well." },
          { speaker: 'other', arabic: 'لا تخاف، بساعدك.', arabicTashkeel: 'لا تْخاف، بَساعْدَك.', transliteration: 'la tkhaaf, b-saa3dak.', english: "Don't worry, I'll help you." }
        ]
      },
      'saudi': {
        otherRoleEnglish: 'A helpful local',
        lines: [
          { speaker: 'student', arabic: 'لو سمحت، ممكن تساعدني؟', arabicTashkeel: 'لَو سَمَحْت، مُمْكِن تْساعِدْنِي؟', transliteration: 'law sama7t, mumkin tsaa3idni?', english: "Excuse me, can you help me?" },
          { speaker: 'other', arabic: 'أكيد، إيش تحتاج؟', arabicTashkeel: 'أَكِيد، إِيش تِحْتاج؟', transliteration: 'akeed, eesh ti7taaj?', english: "Sure, what do you need?" },
          { speaker: 'student', arabic: 'ضعت. ما أفهم كويس.', arabicTashkeel: 'ضِعْت. ما أَفْهَم كْوَيِّس.', transliteration: 'dhi3t. ma afham kwayyis.', english: "I'm lost. I don't understand well." },
          { speaker: 'other', arabic: 'لا تخاف، حساعدك.', arabicTashkeel: 'لا تِخاف، حَساعْدَك.', transliteration: 'la tikhaaf, 7asaa3dak.', english: "Don't worry, I'll help you." }
        ]
      },
      'levantine': {
        otherRoleEnglish: 'A helpful local',
        lines: [
          { speaker: 'student', arabic: 'عفواً، بقدر تساعدني؟', arabicTashkeel: 'عَفْواً، بْقْدَر تْساعِدْنِي؟', transliteration: '3afwan, ba2dar tsa3idni?', english: 'Excuse me, can you help me?' },
          { speaker: 'other', arabic: 'أكيد، شو بدك؟', arabicTashkeel: 'أَكِيد، شُو بِدَّك؟', transliteration: 'akeed, shu biddak?', english: 'Sure, what do you need?' },
          { speaker: 'student', arabic: 'أنا تايه. ما بفهم منيح.', arabicTashkeel: 'أَنا تايِه. ما بِفْهَم مْنِيح.', transliteration: 'ana tayih. ma bifham mneeh.', english: "I'm lost. I don't understand well." },
          { speaker: 'other', arabic: 'لا تقلق، بساعدك.', arabicTashkeel: 'لا تِقْلَق، بْساعْدَك.', transliteration: 'la tiqlaq, bisa3dak.', english: "Don't worry, I'll help you." }
        ]
      },
      'egyptian-arabic': {
        otherRoleEnglish: 'A helpful local',
        lines: [
          { speaker: 'student', arabic: 'لو سمحت، ممكن تساعدني؟', arabicTashkeel: 'لَوْ سَمَحْت، مُمْكِن تِساعِدْنِي؟', transliteration: 'law samaht, mumkin tisa3idni?', english: 'Excuse me, can you help me?' },
          { speaker: 'other', arabic: 'أكيد، عايز إيه؟', arabicTashkeel: 'أَكِيد، عايِز إِيه؟', transliteration: 'akeed, 3ayiz eih?', english: 'Sure, what do you need?' },
          { speaker: 'student', arabic: 'أنا تايه. مش فاهم كويس.', arabicTashkeel: 'أَنا تايِه. مِش فاهِم كْوَيِّس.', transliteration: 'ana tayih. mish fahim kwayyis.', english: "I'm lost. I don't understand well." },
          { speaker: 'other', arabic: 'متقلقش، أنا هساعدك.', arabicTashkeel: 'مَتِقْلَقْش، أَنا هَساعْدَك.', transliteration: 'matq2alaq.sh, ana hasa3dak.', english: "Don't worry, I'll help you." }
        ]
      },
      'fusha': {
        otherRoleEnglish: 'A helpful local',
        lines: [
          { speaker: 'student', arabic: 'عفوًا، هل يمكنك أن تساعدني؟', arabicTashkeel: 'عَفْوًا، هَلْ يُمْكِنُكَ أَنْ تُساعِدَنِي؟', transliteration: '3afwan, hal yumkinuka an tusa3idani?', english: 'Excuse me, can you help me?' },
          { speaker: 'other', arabic: 'بالتأكيد، ماذا تحتاج؟', arabicTashkeel: 'بِالتَّأْكِيد، ماذا تَحْتاج؟', transliteration: 'bit-ta2keed, matha tahtaaj?', english: 'Of course, what do you need?' },
          { speaker: 'student', arabic: 'أنا تائه. لا أفهم جيدًا.', arabicTashkeel: 'أَنا تائِه. لا أَفْهَمُ جَيِّدًا.', transliteration: 'ana ta2ih. la afham jayyidan.', english: "I am lost. I don't understand well." },
          { speaker: 'other', arabic: 'لا تقلق، سأساعدك.', arabicTashkeel: 'لا تَقْلَق، سَأُساعِدُك.', transliteration: 'la taqlaq, sa-usa3iduk.', english: "Don't worry, I will help you." }
        ]
      }
    }
  },
  {
    id: 'talking-about-family',
    title: 'Talking About Family',
    emoji: '👨‍👩‍👧',
    description: 'Talk about your family — brothers, sisters, parents.',
    missions: ['Say how many brothers or sisters you have', 'Say something about your parents', 'Ask about their family'],
    level: 'beginner',
    dialogs: {
      'iraqi': {
        otherRoleEnglish: 'A friend',
        lines: [
          { speaker: 'other', arabic: 'عندك إخوان؟', arabicTashkeel: 'عِنْدَك إِخْوان؟', transliteration: '3indak ikhwaan?', english: "Do you have siblings?" },
          { speaker: 'student', arabic: 'عندي أخ وأخت.', arabicTashkeel: 'عِنْدِي أَخ وْأُخْت.', transliteration: '3indi akh w-ukht.', english: "I have a brother and a sister." },
          { speaker: 'other', arabic: 'وين ساكنين؟', arabicTashkeel: 'وَيْن ساكْنِين؟', transliteration: 'wein saakneen?', english: "Where do they live?" },
          { speaker: 'student', arabic: 'ساكنين ويا أهلي بكندا.', arabicTashkeel: 'ساكْنِين وِيّا أَهْلِي بْكَنَدا.', transliteration: 'saakneen wiyya ahli b-Canada.', english: "They live with my parents in Canada." },
          { speaker: 'other', arabic: 'أخوك شيشتغل؟', arabicTashkeel: 'أَخُوك شْيِشْتِغِل؟', transliteration: 'akhook shyishtighil?', english: "What does your brother do?" },
          { speaker: 'student', arabic: 'أخوي مدرس، وأختي بعدها طالبة.', arabicTashkeel: 'أَخُوي مُدَرِّس، وْأُخْتِي بَعَدْها طالِبَة.', transliteration: 'akhooya mudarris, w-ukhti ba3adha taaliba.', english: "My brother is a teacher, and my sister is still a student." }
        ]
      },
      'khaleeji': {
        otherRoleEnglish: 'A friend',
        lines: [
          { speaker: 'other', arabic: 'عندك إخوان؟', arabicTashkeel: 'عِنْدَك إِخْوان؟', transliteration: '3indak ikhwaan?', english: "Do you have siblings?" },
          { speaker: 'student', arabic: 'عندي أخ وأخت.', arabicTashkeel: 'عِنْدِي أَخ وْأُخْت.', transliteration: '3indi akh w-ukht.', english: "I have a brother and a sister." },
          { speaker: 'other', arabic: 'وين ساكنين؟', arabicTashkeel: 'وَيْن ساكْنِين؟', transliteration: 'wain saakneen?', english: "Where do they live?" },
          { speaker: 'student', arabic: 'ساكنين مع أهلي في كندا.', arabicTashkeel: 'ساكْنِين مَعَ أَهْلِي فِي كَنَدا.', transliteration: 'saakneen ma3a ahli fi Canada.', english: "They live with my parents in Canada." },
          { speaker: 'other', arabic: 'أخوك شو يشتغل؟', arabicTashkeel: 'أَخُوك شُو يِشْتِغِل؟', transliteration: 'akhook shu yishtighil?', english: "What does your brother do?" },
          { speaker: 'student', arabic: 'أخوي مدرس، وأختي لين الحين طالبة.', arabicTashkeel: 'أَخُوي مُدَرِّس، وْأُخْتِي لَيْن الْحِين طالِبَة.', transliteration: 'akhooy mudarris, w-ukhti lain il-7een taaliba.', english: "My brother is a teacher, and my sister is still a student." }
        ]
      },
      'saudi': {
        otherRoleEnglish: 'A friend',
        lines: [
          { speaker: 'other', arabic: 'عندك إخوان؟', arabicTashkeel: 'عِنْدَك إِخْوان؟', transliteration: '3indak ikhwaan?', english: "Do you have siblings?" },
          { speaker: 'student', arabic: 'عندي أخ وأخت.', arabicTashkeel: 'عِنْدِي أَخ وْأُخْت.', transliteration: '3indi akh w-ukht.', english: "I have a brother and a sister." },
          { speaker: 'other', arabic: 'فين ساكنين؟', arabicTashkeel: 'فِين ساكْنِين؟', transliteration: 'feen saakneen?', english: "Where do they live?" },
          { speaker: 'student', arabic: 'ساكنين مع أهلي في كندا.', arabicTashkeel: 'ساكْنِين مَعَ أَهْلِي فِي كَنَدا.', transliteration: 'saakneen ma3a ahli fi Canada.', english: "They live with my parents in Canada." },
          { speaker: 'other', arabic: 'أخوك إيش يشتغل؟', arabicTashkeel: 'أَخُوك إِيش يِشْتَغِل؟', transliteration: 'akhook eesh yishtaghil?', english: "What does your brother do?" },
          { speaker: 'student', arabic: 'أخويا مدرس، وأختي لسا طالبة.', arabicTashkeel: 'أَخُويا مُدَرِّس، وْأُخْتِي لِسّا طالِبَة.', transliteration: 'akhooya mudarris, w-ukhti lissa taaliba.', english: "My brother is a teacher, and my sister is still a student." }
        ]
      },
      'levantine': {
        otherRoleEnglish: 'A friend',
        lines: [
          { speaker: 'other', arabic: 'عندك إخوة؟', arabicTashkeel: 'عِنْدَك إِخْوِة؟', transliteration: '3indak ikhweh?', english: 'Do you have siblings?' },
          { speaker: 'student', arabic: 'عندي أخ وأخت.', arabicTashkeel: 'عِنْدِي أَخ وْأُخْت.', transliteration: '3indi akh w-ikht.', english: 'I have one brother and one sister.' },
          { speaker: 'other', arabic: 'وين ساكنين؟', arabicTashkeel: 'وَيْن ساكْنِين؟', transliteration: 'wein sakneen?', english: 'Where do they live?' },
          { speaker: 'student', arabic: 'ساكنين مع أهلي في كندا.', arabicTashkeel: 'ساكْنِين مَع أَهْلِي فِي كَنَدا.', transliteration: 'sakneen ma3 ahli fi Canada.', english: 'They live with my parents in Canada.' },
          { speaker: 'other', arabic: 'شو بيشتغل أخوك؟', arabicTashkeel: 'شُو بْيِشْتِغِل أَخُوك؟', transliteration: 'shu bishtighil akhook?', english: 'What does your brother do?' },
          { speaker: 'student', arabic: 'أخوي أستاذ، وأختي لسّا طالبة.', arabicTashkeel: 'أَخُوي أُسْتاذ، وْأُخْتِي لِسّا طالْبِة.', transliteration: 'akhooy ustaz, w-ikhti lissa talbeh.', english: 'My brother is a teacher, and my sister is still a student.' }
        ]
      },
      'egyptian-arabic': {
        otherRoleEnglish: 'A friend',
        lines: [
          { speaker: 'other', arabic: 'عندك إخوات؟', arabicTashkeel: 'عَنْدَك إِخْوات؟', transliteration: '3andak ikhwaat?', english: 'Do you have siblings?' },
          { speaker: 'student', arabic: 'عندي أخ وأخت.', arabicTashkeel: 'عَنْدِي أَخّ وِأُخْت.', transliteration: '3andi akh wi ukht.', english: 'I have a brother and a sister.' },
          { speaker: 'other', arabic: 'ساكنين فين؟', arabicTashkeel: 'ساكْنِين فِين؟', transliteration: 'sakneen fein?', english: 'Where do they live?' },
          { speaker: 'student', arabic: 'ساكنين مع أهلي في كندا.', arabicTashkeel: 'ساكْنِين مَع أَهْلِي فِي كَنَدا.', transliteration: 'sakneen ma3 ahli fi Canada.', english: 'They live with my parents in Canada.' },
          { speaker: 'other', arabic: 'أخوك بيشتغل إيه؟', arabicTashkeel: 'أَخُوك بِيِشْتَغَل إِيه؟', transliteration: 'akhook biyishtaghal eih?', english: 'What does your brother do?' },
          { speaker: 'student', arabic: 'أخويا مدرس، وأختي لسه طالبة.', arabicTashkeel: 'أَخُويا مُدَرِّس، وِأُخْتِي لِسَّه طالْبَة.', transliteration: 'akhooya mudarris, w-ukhti lissa talba.', english: 'My brother is a teacher, and my sister is still a student.' }
        ]
      },
      'fusha': {
        otherRoleEnglish: 'A friend',
        lines: [
          { speaker: 'other', arabic: 'هل لديك إخوة؟', arabicTashkeel: 'هَلْ لَدَيْكَ إِخْوَة؟', transliteration: 'hal ladayka ikhwa?', english: 'Do you have siblings?' },
          { speaker: 'student', arabic: 'لديّ أخ وأخت.', arabicTashkeel: 'لَدَيَّ أَخٌ وَأُخْت.', transliteration: 'ladayya akh wa-ukht.', english: 'I have a brother and a sister.' },
          { speaker: 'other', arabic: 'أين يعيشون؟', arabicTashkeel: 'أَيْنَ يَعِيشُون؟', transliteration: 'ayna ya3eeshoon?', english: 'Where do they live?' },
          { speaker: 'student', arabic: 'يعيشون مع والديّ في كندا.', arabicTashkeel: 'يَعِيشُونَ مَعَ والِدَيَّ فِي كَنَدا.', transliteration: 'ya3eeshoon ma3a walidayya fi Canada.', english: 'They live with my parents in Canada.' },
          { speaker: 'other', arabic: 'ماذا يعمل أخوك؟', arabicTashkeel: 'ماذا يَعْمَلُ أَخُوك؟', transliteration: 'matha ya3mal akhook?', english: 'What does your brother do?' },
          { speaker: 'student', arabic: 'أخي معلّم، وأختي ما زالت طالبة.', arabicTashkeel: 'أَخِي مُعَلِّم، وَأُخْتِي ما زالَتْ طالِبَة.', transliteration: 'akhi mu3allim, wa-ukhti ma zalat taliba.', english: 'My brother is a teacher, and my sister is still a student.' }
        ]
      },
      // Darija drafted from general Moroccan patterns; needs a native-speaker check.
      'darija': {
        otherRoleEnglish: 'A friend',
        lines: [
          { speaker: 'other', arabic: 'عندك خوت؟', arabicTashkeel: 'عَنْدَك خُوت؟', transliteration: '3ndek khut?', english: 'Do you have siblings?' },
          { speaker: 'student', arabic: 'عندي خويا وختي.', arabicTashkeel: 'عَنْدِي خُويا وَخْتِي.', transliteration: '3ndi khuya w khti.', english: 'I have a brother and a sister.' },
          { speaker: 'other', arabic: 'فين ساكنين؟', arabicTashkeel: 'فِين ساكْنِين؟', transliteration: 'fin saknin?', english: 'Where do they live?' },
          { speaker: 'student', arabic: 'ساكنين مع والديا ف كندا.', arabicTashkeel: 'ساكْنِين مْعَ والِدِيّا فْ كَنَدا.', transliteration: 'saknin m3a waldiya f Canada.', english: 'They live with my parents in Canada.' },
          { speaker: 'other', arabic: 'أش خدام خوك؟', arabicTashkeel: 'أَش خَدّام خُوك؟', transliteration: 'ash khddam khuk?', english: 'What does your brother do?' },
          { speaker: 'student', arabic: 'خويا أستاذ، وختي باقا طالبة.', arabicTashkeel: 'خُويا أُسْتاذ، وَخْتِي باقا طالِبَة.', transliteration: 'khuya ustad, w khti baqa taliba.', english: 'My brother is a teacher, and my sister is still a student.' }
        ]
      }
    }
  },
  {
    id: 'at-the-restaurant',
    title: 'At the Restaurant',
    emoji: '🍽️',
    description: 'Order food and ask for the bill.',
    missions: ['Order a dish', 'Ask what they recommend', 'Ask for the bill'],
    level: 'beginner',
    dialogs: {
      'iraqi': {
        otherRoleEnglish: 'Waiter',
        lines: [
          { speaker: 'other', arabic: 'شتريد تاكل اليوم؟', arabicTashkeel: 'شْتْرِيد تاكُل الْيُوم؟', transliteration: 'shtreed taakul il-yoom?', english: "What would you like to eat today?" },
          { speaker: 'student', arabic: 'أريد تمن ومرق رجاءً.', arabicTashkeel: 'أَرِيد تِمَّن وْمَرَق رَجاءً.', transliteration: 'areed timman w-marag rajaa2an.', english: "I want rice and stew, please." },
          { speaker: 'other', arabic: 'وشتشرب؟', arabicTashkeel: 'وْشْتِشْرَب؟', transliteration: 'w-shtishrab?', english: "And what would you like to drink?" },
          { speaker: 'student', arabic: 'ماي، شكراً. والحساب رجاءً.', arabicTashkeel: 'ماي، شُكْراً. وِالْحِساب رَجاءً.', transliteration: 'maay, shukran. wil-7isaab rajaa2an.', english: "Water, thanks. And the bill, please." }
        ]
      },
      'khaleeji': {
        otherRoleEnglish: 'Waiter',
        lines: [
          { speaker: 'other', arabic: 'شو تبي تاكل اليوم؟', arabicTashkeel: 'شُو تَبِي تاكِل الْيُوم؟', transliteration: 'shu tabi taakil il-yoom?', english: "What would you like to eat today?" },
          { speaker: 'student', arabic: 'أبي مجبوس دياي لو سمحت.', arabicTashkeel: 'أَبِي مَجْبُوس دْياي لَو سَمَحْت.', transliteration: 'abi machboos diyaay law sama7t.', english: "I want chicken machboos, please." },
          { speaker: 'other', arabic: 'وشو تبي تشرب؟', arabicTashkeel: 'وْشُو تَبِي تِشْرَب؟', transliteration: 'w-shu tabi tishrab?', english: "And what would you like to drink?" },
          { speaker: 'student', arabic: 'ماي، مشكور. والحساب لو سمحت.', arabicTashkeel: 'ماي، مَشْكُور. وِالْحْساب لَو سَمَحْت.', transliteration: 'maay, mashkoor. wil-7saab law sama7t.', english: "Water, thanks. And the bill, please." }
        ]
      },
      'saudi': {
        otherRoleEnglish: 'Waiter',
        lines: [
          { speaker: 'other', arabic: 'إيش تبغى تاكل اليوم؟', arabicTashkeel: 'إِيش تِبْغَى تاكُل الْيُوم؟', transliteration: 'eesh tibgha taakul il-yoom?', english: "What would you like to eat today?" },
          { speaker: 'student', arabic: 'أبغى كبسة دجاج لو سمحت.', arabicTashkeel: 'أَبْغَى كَبْسَة دَجاج لَو سَمَحْت.', transliteration: 'abgha kabsat dajaaj law sama7t.', english: "I want chicken kabsa, please." },
          { speaker: 'other', arabic: 'وإيش تبغى تشرب؟', arabicTashkeel: 'وْإِيش تِبْغَى تِشْرَب؟', transliteration: 'w-eesh tibgha tishrab?', english: "And what would you like to drink?" },
          { speaker: 'student', arabic: 'موية، شكراً. والحساب لو سمحت.', arabicTashkeel: 'مُويَة، شُكْراً. وِالْحِساب لَو سَمَحْت.', transliteration: 'mooya, shukran. wil-7isaab law sama7t.', english: "Water, thanks. And the bill, please." }
        ]
      },
      'levantine': {
        otherRoleEnglish: 'Waiter',
        lines: [
          { speaker: 'other', arabic: 'شو بتحب تاكل اليوم؟', arabicTashkeel: 'شُو بِتْحِبّ تاكُل الْيُوم؟', transliteration: 'shu bithibb takul al-yom?', english: 'What would you like to eat today?' },
          { speaker: 'student', arabic: 'بدي شاورما دجاج، من فضلك.', arabicTashkeel: 'بِدِّي شاوَرْما دْجاج، مِن فَضْلَك.', transliteration: 'biddi shawarma djaj, min fadlak.', english: "I'd like chicken shawarma, please." },
          { speaker: 'other', arabic: 'تحب تشرب شي؟', arabicTashkeel: 'تْحِبّ تِشْرَب شِي؟', transliteration: 'tihibb tishrab shi?', english: 'Would you like to drink something?' },
          { speaker: 'student', arabic: 'كاسة مي، شكراً. والحساب لو سمحت.', arabicTashkeel: 'كاسِة مَيّ، شُكْراً. وِالْحْساب لَو سَمَحْت.', transliteration: 'kaaset mayy, shukran. wal-hsab law samaht.', english: 'A glass of water, thanks. And the bill, please.' }
        ]
      },
      'egyptian-arabic': {
        otherRoleEnglish: 'Waiter',
        lines: [
          { speaker: 'other', arabic: 'تحب تاكل إيه النهارده؟', arabicTashkeel: 'تِحِبّ تاكُل إِيه النَّهارْدَه؟', transliteration: 'tihibb takul eih in-naharda?', english: 'What would you like to eat today?' },
          { speaker: 'student', arabic: 'عايز كشري من فضلك.', arabicTashkeel: 'عايِز كُشَرِي مِن فَضْلَك.', transliteration: '3ayiz kushari min fadlak.', english: 'I want koshari, please.' },
          { speaker: 'other', arabic: 'تشرب إيه؟', arabicTashkeel: 'تِشْرَب إِيه؟', transliteration: 'tishrab eih?', english: 'What would you like to drink?' },
          { speaker: 'student', arabic: 'مية، شكراً. والحساب لو سمحت.', arabicTashkeel: 'مَيَّة، شُكْراً. وِالْحِساب لَوْ سَمَحْت.', transliteration: 'mayya, shukran. wal-hisab law samaht.', english: 'Water, thanks. And the bill, please.' }
        ]
      },
      'fusha': {
        otherRoleEnglish: 'Waiter',
        lines: [
          { speaker: 'other', arabic: 'ماذا تودّ أن تأكل اليوم؟', arabicTashkeel: 'ماذا تَوَدُّ أَنْ تَأْكُلَ الْيَوْم؟', transliteration: 'matha tawadd an ta2kul al-yawm?', english: 'What would you like to eat today?' },
          { speaker: 'student', arabic: 'أريد دجاجًا مشويًا من فضلك.', arabicTashkeel: 'أُرِيدُ دَجاجًا مَشْوِيًّا مِنْ فَضْلِك.', transliteration: 'ureed dajaajan mashwiyyan min fadlik.', english: 'I would like grilled chicken, please.' },
          { speaker: 'other', arabic: 'هل تودّ أن تشرب شيئًا؟', arabicTashkeel: 'هَلْ تَوَدُّ أَنْ تَشْرَبَ شَيْئًا؟', transliteration: 'hal tawadd an tashrab shay2an?', english: 'Would you like something to drink?' },
          { speaker: 'student', arabic: 'كوب ماء من فضلك. والحساب لاحقًا.', arabicTashkeel: 'كُوبُ ماءٍ مِنْ فَضْلِك. وَالْحِسابُ لاحِقًا.', transliteration: 'koob ma2 min fadlik. wal-hisaab lahiqan.', english: 'A glass of water, please. And the bill later.' }
        ]
      }
    }
  },
  {
    id: 'telling-time',
    title: 'Asking the Time',
    emoji: '🕒',
    description: 'Ask what time it is and answer about your day.',
    missions: ['Ask what time it is', 'Say the time', 'Say what you do at a time of day'],
    level: 'beginner',
    dialogs: {
      'iraqi': {
        otherRoleEnglish: 'A friend',
        lines: [
          { speaker: 'student', arabic: 'الساعة بيش هسة؟', arabicTashkeel: 'السّاعَة بِيش هَسَّة؟', transliteration: 'is-saa3a beesh hassa?', english: "What time is it now?" },
          { speaker: 'other', arabic: 'الساعة ثلاثة وربع.', arabicTashkeel: 'السّاعَة ثْلاثَة وْرُبُع.', transliteration: 'is-saa3a thlaatha w-rubu3.', english: "It's three fifteen." },
          { speaker: 'student', arabic: 'لازم أروح، عندي دوام.', arabicTashkeel: 'لازِم أَرُوح، عِنْدِي دَوام.', transliteration: 'laazim aroo7, 3indi dawaam.', english: "I have to go, I have work." },
          { speaker: 'other', arabic: 'زين، أشوفك بعدين.', arabicTashkeel: 'زَيْن، أَشُوفَك بَعْدَيْن.', transliteration: 'zein, ashoofak ba3dein.', english: "Okay, see you later." }
        ]
      },
      'khaleeji': {
        otherRoleEnglish: 'A friend',
        lines: [
          { speaker: 'student', arabic: 'كم الساعة الحين؟', arabicTashkeel: 'كَم السّاعَة الْحِين؟', transliteration: 'cham is-saa3a il-7een?', english: "What time is it now?" },
          { speaker: 'other', arabic: 'الساعة ثلاث وربع.', arabicTashkeel: 'السّاعَة ثَلاث وْرُبُع.', transliteration: 'is-saa3a thalaath w-rubu3.', english: "It's three fifteen." },
          { speaker: 'student', arabic: 'لازم أروح، عندي دوام.', arabicTashkeel: 'لازِم أَرُوح، عِنْدِي دَوام.', transliteration: 'laazim aroo7, 3indi dawaam.', english: "I have to go, I have work." },
          { speaker: 'other', arabic: 'زين، أشوفك بعدين.', arabicTashkeel: 'زَيْن، أَشُوفَك بَعْدَيْن.', transliteration: 'zain, ashoofak ba3dain.', english: "Okay, see you later." }
        ]
      },
      'saudi': {
        otherRoleEnglish: 'A friend',
        lines: [
          { speaker: 'student', arabic: 'كم الساعة دحين؟', arabicTashkeel: 'كَم السّاعَة دَحِين؟', transliteration: 'kam is-saa3a da7een?', english: "What time is it now?" },
          { speaker: 'other', arabic: 'الساعة تلاتة وربع.', arabicTashkeel: 'السّاعَة تَلاتَة وْرُبْع.', transliteration: 'is-saa3a talaata w-rub3.', english: "It's three fifteen." },
          { speaker: 'student', arabic: 'لازم أروح، عندي دوام.', arabicTashkeel: 'لازِم أَرُوح، عِنْدِي دَوام.', transliteration: 'laazim arooh, 3indi dawaam.', english: "I have to go, I have work." },
          { speaker: 'other', arabic: 'طيب، أشوفك بعدين.', arabicTashkeel: 'طَيِّب، أَشُوفَك بَعْدَيْن.', transliteration: 'tayyib, ashoofak ba3dain.', english: "Okay, see you later." }
        ]
      },
      'levantine': {
        otherRoleEnglish: 'A friend',
        lines: [
          { speaker: 'student', arabic: 'قديش الساعة هلق؟', arabicTashkeel: 'قَدَّيْش السّاعَة هَلَّق؟', transliteration: 'addeesh as-sa3a halla2?', english: 'What time is it now?' },
          { speaker: 'other', arabic: 'الساعة تلاتة وربع.', arabicTashkeel: 'السّاعَة تْلاتِة وْرُبْع.', transliteration: 'as-sa3a tlateh w-rub3.', english: "It's three fifteen." },
          { speaker: 'student', arabic: 'يلا، لازم أروح. عندي شغل.', arabicTashkeel: 'يَلّا، لازِم أَرُوح. عِنْدِي شُغْل.', transliteration: 'yalla, lazim aruh. 3indi shughl.', english: 'Okay, I have to go. I have work.' },
          { speaker: 'other', arabic: 'تمام، بشوفك بعدين.', arabicTashkeel: 'تَمام، بْشُوفَك بَعْدَيْن.', transliteration: 'tamam, bshufak ba3dein.', english: 'Okay, see you later.' }
        ]
      },
      'egyptian-arabic': {
        otherRoleEnglish: 'A friend',
        lines: [
          { speaker: 'student', arabic: 'الساعة كام دلوقتي؟', arabicTashkeel: 'السّاعَة كام دِلْوَقْتِي؟', transliteration: 'as-sa3a kam dilwa2ti?', english: 'What time is it now?' },
          { speaker: 'other', arabic: 'الساعة تلاتة وربع.', arabicTashkeel: 'السّاعَة تَلاتَة وِرُبْع.', transliteration: 'as-sa3a talata w-rub3.', english: "It's three fifteen." },
          { speaker: 'student', arabic: 'لازم أمشي، عندي شغل.', arabicTashkeel: 'لازِم أَمْشِي، عَنْدِي شُغْل.', transliteration: 'lazim amshi, 3andi shoghl.', english: 'I have to go, I have work.' },
          { speaker: 'other', arabic: 'تمام، أشوفك بعدين.', arabicTashkeel: 'تَمام، أَشُوفَك بَعْدِين.', transliteration: 'tamam, ashufak ba3dein.', english: 'Okay, see you later.' }
        ]
      },
      'fusha': {
        otherRoleEnglish: 'A friend',
        lines: [
          { speaker: 'student', arabic: 'كم الساعة الآن؟', arabicTashkeel: 'كَمِ السّاعَةُ الْآن؟', transliteration: 'kam as-sa3a al-2aan?', english: 'What time is it now?' },
          { speaker: 'other', arabic: 'الساعة الثالثة والربع.', arabicTashkeel: 'السّاعَةُ الثّالِثَةُ وَالرُّبْع.', transliteration: 'as-sa3a ath-thalitha war-rub3.', english: "It's three fifteen." },
          { speaker: 'student', arabic: 'يجب أن أذهب. لديّ عمل.', arabicTashkeel: 'يَجِبُ أَنْ أَذْهَب. لَدَيَّ عَمَل.', transliteration: 'yajib an adhhab. ladayya 3amal.', english: 'I must go. I have work.' },
          { speaker: 'other', arabic: 'حسنًا، إلى اللقاء.', arabicTashkeel: 'حَسَنًا، إِلَى اللِّقاء.', transliteration: 'hasanan, ila al-liqaa2.', english: 'Okay, goodbye.' }
        ]
      }
    }
  }
];

/** First onboarding conversation for each "why are you learning" answer. */
const ONBOARDING_SCENARIO_BY_REASON: Record<string, string> = {
  Travel: 'ordering-coffee',
  Heritage: 'talking-about-family'
};

/**
 * The scripted conversation onboarding opens with: picked from the learner's
 * reason, falling back to "Introducing Yourself" when there's no match or no
 * dialog in their dialect.
 */
export function onboardingScenario(reason: string | null | undefined, dialect: Dialect): TutorScenario | undefined {
  const preferredId = (reason && ONBOARDING_SCENARIO_BY_REASON[reason]) || 'introducing-yourself';
  const preferred = TUTOR_SCENARIOS.find((s) => s.id === preferredId);
  if (preferred?.dialogs[dialect]) return preferred;
  return TUTOR_SCENARIOS.find((s) => s.id === 'introducing-yourself');
}

/**
 * Onboarding plays a short cut of the dialog: three lines, you → them → you,
 * starting on the learner's first line (the one the Read step just showed) and
 * ending on an answer rather than an unanswered question.
 */
const ONBOARDING_LINES: Record<string, number[]> = {
  'introducing-yourself': [0, 1, 4],
  'ordering-coffee': [1, 2, 3],
  'talking-about-family': [1, 2, 3]
};

export function onboardingLines(scenario: TutorScenario | undefined, dialect: Dialect): ScenarioLine[] {
  const lines = scenario?.dialogs[dialect]?.lines ?? [];
  const keep = scenario && ONBOARDING_LINES[scenario.id];
  if (!keep) return lines;
  return keep.map((i) => lines[i]).filter((line): line is ScenarioLine => !!line);
}
