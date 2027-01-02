<script lang="ts">
	import { fitVisualViewport } from '$lib/actions/fit-visual-viewport';
	import { resolve } from '$app/paths';
	import { onMount, untrack } from 'svelte';
	import { get } from 'svelte/store';
	import {
		currentDialect,
		tutorConversation,
		tutorConversationId,
		tutorSelectedDialect
	} from '$lib/store/store';
	import RecordButton from '$lib/components/RecordButton.svelte';
	import AudioLoading from '$lib/components/AudioLoading.svelte';
	import AudioButton from '$lib/components/AudioButton.svelte';
	import Similarity from '$lib/components/Similarity.svelte';
	import MessageBubble from '$lib/components/tutor/ConversationMessage.svelte';
	import DiacriticsToggle from '$lib/components/DiacriticsToggle.svelte';
	import TutorAbout from '$lib/components/tutor/TutorAbout.svelte';
	import VoiceScenario from '$lib/components/tutor/VoiceScenario.svelte';
	import type { GuidedScript } from '$lib/guided/types';
	import type { ChatLine } from '$lib/guided/runner';
	import { arabicFor } from '$lib/stores/tashkeel.svelte';
	import PaywallModal from '$lib/components/PaywallModal.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import DialectComparisonModal from '$lib/components/dialect-shared/sentences/DialectComparisonModal.svelte';
	import DefinitionModal from '$lib/components/dialect-shared/sentences/DefinitionModal.svelte';
	import ConversationSummaryModal from '$lib/components/ConversationSummaryModal.svelte';
	import { type Dialect, type ConversationMessage } from '$lib/types/index';
	import type { DialectComparisonSchema } from '$lib/utils/gemini-schemas';
	import { getDefaultDialect } from '$lib/helpers/get-default-dialect';
	import { updateKeyboardStyle } from '$lib/helpers/update-keyboard-style';
	import { trackEvent } from '$lib/analytics';
	import { TUTOR_SCENARIOS, type TutorScenario } from '$lib/constants/tutor-scenarios';
	import { calculateWordSimilarity } from '$lib/utils/pronunciation-similarity';
	import { isSelectableDialect } from '$lib/constants/dialects';
	import { resolveVariety, varietiesFor } from '$lib/constants/varieties';

	let { data } = $props();

	// Definition modal state
	let isDefinitionModalOpen = $state(false);
	let activeWord = $state<{
		english: string;
		arabic: string;
		transliterated: string;
		description: string;
		isLoading: boolean;
		type: string;
	} | null>(null);

	function setActiveWord(word: any) {
		activeWord = word;
		isDefinitionModalOpen = true;
	}

	function closeDefinitionModal() {
		isDefinitionModalOpen = false;
		activeWord = null;
	}

	async function handleWordClick(
		word: string,
		type: 'arabic' | 'english' | 'transliteration',
		message: ConversationMessage
	) {
		const cleanWord = word.replace(/[،,]/g, '');
		const isSingleWordDefinition =
			type === 'arabic' && cleanWord.trim().split(/\s+/).filter(Boolean).length === 1;
		trackEvent('tutor_word_definition_requested', {
			word: cleanWord,
			type,
			dialect: selectedDialect
		});

		setActiveWord({
			english: '',
			arabic: '',
			transliterated: '',
			description: '',
			isLoading: true,
			type: ''
		});

		try {
			const res = await fetch('/api/definition-sentence', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ variety: selectedVariety, 
					word: cleanWord,
					type: type,
					sentence: {
						arabic: message.arabic || '',
						english: message.english || '',
						transliteration: message.transliteration || ''
					},
					dialect: selectedDialect,
					isSingleWordDefinition
				})
			});

			const data = await res.json();

			setActiveWord({
				english: type === 'english' ? cleanWord : '',
				arabic: type === 'arabic' ? cleanWord : '',
				transliterated: type === 'transliteration' ? cleanWord : '',
				description: data.message?.message?.content || data.message?.content || '',
				isLoading: false,
				type: type
			});
		} catch (err) {
			console.error('Error fetching definition:', err);
			setActiveWord({
				english: type === 'english' ? cleanWord : '',
				arabic: type === 'arabic' ? cleanWord : '',
				transliterated: type === 'transliteration' ? cleanWord : '',
				description: 'Failed to get definition. Please try again.',
				isLoading: false,
				type: type
			});
		}
	}

	let isModalOpen = $state(false);
	let hasActiveSubscription = $derived(data.hasActiveSubscription);
	let learningInsights = $derived(data.learningInsights || []);
	let recentConversations = $derived(data.recentConversations || []);

	function openPaywallModal() {
		isModalOpen = true;
	}

	function handleCloseModal() {
		isModalOpen = false;
	}

	onMount(() => {
		currentDialect.set('');

		// Default to the native keyboard on mobile; style the virtual one.
		if (typeof window !== 'undefined' && window.innerWidth < 768) {
			keyboard = 'physical';
		}
		updateKeyboardStyle();

		autoPlayAudio = localStorage.getItem('tutor-autoplay') !== 'off';

		freeStepsUsed = Number(localStorage.getItem(FREE_TRIAL_KEY)) || 0;

		freeScenario = localStorage.getItem(FREE_SCENARIO_KEY);
	});

	const dialectOptions = [
		{
			value: 'egyptian-arabic',
			label: 'Egyptian Arabic',
			short: 'Egyptian',
			emoji: '🇪🇬',
			accent: '#f59e0b',
			deep: '#b45309'
		},
		{
			value: 'fusha',
			label: 'Modern Standard Arabic',
			short: 'MSA',
			emoji: '📖',
			accent: '#8b5cf6',
			deep: '#6d28d9'
		},
		{
			value: 'levantine',
			label: 'Levantine Arabic',
			short: 'Levantine',
			emoji: '🇱🇧',
			accent: '#10b981',
			deep: '#047857'
		},
		{
			value: 'iraqi',
			label: 'Iraqi Arabic',
			short: 'Iraqi',
			emoji: '🇮🇶',
			accent: '#dc2626',
			deep: '#991b1b'
		},
		{
			value: 'khaleeji',
			label: 'Gulf Arabic',
			short: 'Khaleeji',
			emoji: '🇦🇪',
			accent: '#c026d3',
			deep: '#86198f'
		},
		{
			value: 'saudi',
			label: 'Saudi Arabic',
			short: 'Saudi',
			emoji: '🇸🇦',
			accent: '#2563eb',
			deep: '#1e40af'
		}
	].filter((d) => isSelectableDialect(d.value));

	// Scenario accents cycle so the grid reads as a set of distinct places to go.
	const scenarioAccents = [
		{ accent: '#0ea5e9', deep: '#0369a1' },
		{ accent: '#f59e0b', deep: '#b45309' },
		{ accent: '#10b981', deep: '#047857' },
		{ accent: '#8b5cf6', deep: '#6d28d9' },
		{ accent: '#f43f5e', deep: '#9f1239' },
		{ accent: '#6366f1', deep: '#4338ca' }
	];

	// Mode: 'conversation' or 'practice'
	type TutorMode = 'conversation' | 'practice';
	let mode = $state<TutorMode>('conversation');

	let selectedDialect = $state<Dialect>(
		(data.classSession?.dialect as Dialect) ||
			(data.resumeDialect as Dialect) ||
			(get(tutorSelectedDialect) as Dialect) ||
			(getDefaultDialect(data.user) as Dialect)
	);

	// Scenario picker state (beginner conversation starters)
	interface HintData {
		arabic: string;
		arabicTashkeel?: string;
		transliteration: string;
		english: string;
	}
	let activeScenarioContext = $state<TutorScenario | null>(null);
	let hintsVisible = $state(true);
	// Up to three tap-to-say replies shown under the tutor's latest message.
	let currentHints = $state<HintData[]>([]);
	let isLoadingHint = $state(false);

	// Global transcript display toggles. These are the defaults each message follows
	// until it is individually toggled (see ConversationMessage's local overrides).
	let displayEnglish = $state(false);
	let displayTransliteration = $state(false);
	let displayHint = $state(false);
	let autoPlayAudio = $state(true);
	let playingMessageId = $state<string | null>(null);
	let chatError = $state<{ message: string; retry: (() => void) | null } | null>(null);

	function toggleAutoPlay() {
		autoPlayAudio = !autoPlayAudio;
		trackEvent('tutor_autoplay_toggled', { enabled: autoPlayAudio });
		if (typeof localStorage !== 'undefined') {
			localStorage.setItem('tutor-autoplay', autoPlayAudio ? 'on' : 'off');
		}
	}

	let scenariosForDialect = $derived(TUTOR_SCENARIOS.filter((s) => s.dialogs[selectedDialect]));

	// The tutor's accent for this session (Lebanese, Kuwaiti, ...). Starts on the
	// learner's own variety, or the dialect's default; picking another doesn't
	// change their saved one.
	function defaultVariety(dialect: string): string | null {
		return resolveVariety(dialect, { target_dialect: data.targetDialect, target_variety: data.targetVariety })?.key ?? null;
	}
	let selectedVariety = $state<string | null>(untrack(() => defaultVariety(selectedDialect)));
	let accentOptions = $derived(varietiesFor(selectedDialect));

	let activeScenarioDialog = $derived(
		activeScenarioContext ? activeScenarioContext.dialogs[selectedDialect] ?? null : null
	);

	// ── Scenario Learn phase (vocab intro before the guided conversation) ──────
	// When a scenario starts, the tutor first walks the learner through the key
	// vocab and a few practice sentences (AI-generated) that build on those words,
	// having them repeat each one aloud before the roleplay conversation begins.
	interface ScenarioVocabItem {
		arabic: string;
		arabicTashkeel?: string;
		transliteration: string;
		english: string;
		teachingLine: string;
		kind: 'word' | 'sentence';
	}
	const PRONUNCIATION_THRESHOLD = 60;
	const MAX_ATTEMPTS_BEFORE_SKIP = 3;
	let scenarioPhase = $state<'learn' | 'practice' | null>(null);
	// Ordered list of learn items: the words first, then the practice sentences.
	let scenarioVocab = $state<ScenarioVocabItem[]>([]);
	let isLoadingVocab = $state(false);
	let vocabError = $state<string | null>(null);
	let currentVocabIndex = $state(0);
	let vocabAttempts = $state(0);
	let vocabResult = $state<{ similarity: number; passed: boolean } | null>(null);

	let currentVocabItem = $derived(scenarioVocab[currentVocabIndex] ?? null);
	let canSkipVocab = $derived(vocabAttempts >= MAX_ATTEMPTS_BEFORE_SKIP);

	// Role-play goals the student has completed (indexes into the scenario's missions).
	let missionsDone = $state<number[]>([]);
	let scenarioMissions = $derived(
		scenarioPhase === 'practice' ? (activeScenarioContext?.missions ?? []) : []
	);
	let missionsComplete = $derived(
		scenarioMissions.length > 0 && scenarioMissions.every((_, i) => missionsDone.includes(i))
	);

	// ── Free trial ─────────────────────────────────────────────────────────────
	// Someone landing on /tutor without a subscription gets a few Learn steps of
	// the preloaded beginner scenario before the paywall, so a first visit is a
	// real practice session rather than an immediate upsell. The count is kept in
	// localStorage so refreshing doesn't hand out a fresh allowance.
	const FREE_TRIAL_STEPS = 3;
	const FREE_TRIAL_KEY = 'tutor-free-steps-used';
	let freeStepsUsed = $state(0);
	let trialActive = $derived(
		!hasActiveSubscription && scenarioPhase === 'learn' && freeStepsUsed < FREE_TRIAL_STEPS
	);
	let freeStepsLeft = $derived(Math.max(0, FREE_TRIAL_STEPS - freeStepsUsed));
	// Recording is allowed for subscribers, and for free users spending a trial step.
	let canSpeak = $derived(hasActiveSubscription || trialActive);

	// Spend one trial step. Returns false when that was the last one, so the
	// caller stops instead of advancing.
	function consumeFreeStep(): boolean {
		const used = freeStepsUsed + 1;
		freeStepsUsed = used;
		if (typeof localStorage !== 'undefined') {
			localStorage.setItem(FREE_TRIAL_KEY, String(used));
		}
		if (used >= FREE_TRIAL_STEPS) {
			trackEvent('tutor_free_trial_exhausted', { dialect: selectedDialect });
			openPaywallModal();
			return false;
		}
		return true;
	}

	// Free-conversation starters: course lessons they finished lately (they have the
	// words for those), topped up with everyday topics, so the chat never starts blank.
	const EVERYDAY_TOPICS = ['Your day', 'Food you like', 'Your family', 'Your weekend', 'Your city', 'Work or studies'];
	let topicStarters = $derived.by(() => {
		const fromCourse = (data.recentLessons ?? [])
			.filter((l: { dialect: string; title: string }) => l.dialect === selectedDialect)
			.map((l: { dialect: string; title: string }) => ({ label: l.title, fromCourse: true }));
		const everyday = EVERYDAY_TOPICS.map((label) => ({ label, fromCourse: false }));
		const seen = new Set<string>();
		return [...fromCourse, ...everyday]
			.filter((t) => !seen.has(t.label) && !!seen.add(t.label))
			.slice(0, 6);
	});

	async function startTopic(topic: { label: string; fromCourse: boolean }) {
		if (!hasActiveSubscription) {
			openPaywallModal();
			return;
		}
		if (isProcessing) return;
		trackEvent('tutor_topic_started', { dialect: selectedDialect, from_course: topic.fromCourse });
		chatMinimized = false;
		isProcessing = true;
		try {
			const label = topic.label.charAt(0).toLowerCase() + topic.label.slice(1);
			await sendUserMessage(`Let's talk about ${label}.`, 'en');
		} finally {
			isProcessing = false;
		}
	}

	// Custom scenario: the learner describes what they want to talk about and we
	// build an ad-hoc scenario that runs through the same Learn → Practice flow.
	let showCustomScenarioModal = $state(false);
	let customScenarioText = $state('');

	function createCustomScenario() {
		const text = customScenarioText.trim();
		if (!text) return;

		const scenario: TutorScenario = {
			id: 'custom-' + Date.now(),
			title: text.length > 60 ? text.slice(0, 60) + '…' : text,
			emoji: '✨',
			description: text,
			level: 'beginner',
			dialogs: {
				[selectedDialect]: { otherRoleEnglish: 'Conversation partner', lines: [] }
			}
		};

		trackEvent('tutor_custom_scenario_created', { dialect: selectedDialect });
		showCustomScenarioModal = false;
		customScenarioText = '';
		startScenario(scenario);
	}

	// Scenarios are led by voice wherever one is recorded (npm run build:guided --
	// --record=<dialect>/scenario-<id>). Custom ones, and chats about a class, use the written flow.
	const voiceScripts = import.meta.glob<GuidedScript>('../../lib/data/guided/*/scenario-*.json', { import: 'default' });
	let voiceScenario = $state.raw<{ script: GuidedScript; title: string } | null>(null);

	const voiceScript = (scenario: TutorScenario) =>
		data.classSession ? undefined : voiceScripts[`../../lib/data/guided/${selectedDialect}/scenario-${scenario.id}.json`];

	// Without a subscription, one voice-led scenario is free from start to finish, and can be
	// repeated. It counts once they get past its first section, so a look at one doesn't use it up.
	const FREE_SCENARIO_KEY = 'tutor-free-scenario';
	let freeScenario = $state<string | null>(null);
	const introScenario = TUTOR_SCENARIOS.find((s) => s.id === 'introducing-yourself');

	function voiceScenarioStep(section: number) {
		if (section === 0 || hasActiveSubscription || freeScenario || !voiceScenario) return;
		const { dialect, topicId } = voiceScenario.script;
		freeScenario = `${dialect}/${topicId}`;
		localStorage.setItem(FREE_SCENARIO_KEY, freeScenario);
	}

	// What was said out loud joins the written conversation, so it's still here afterwards.
	function closeVoiceScenario(lines: ChatLine[]) {
		voiceScenario = null;
		// They got as far as the conversation: the free one is done.
		if (!hasActiveSubscription && lines.length) {
			trackEvent('tutor_free_trial_exhausted', { dialect: selectedDialect, format: 'voice' });
			openPaywallModal();
		}
		const now = Date.now();
		conversation = [
			...conversation,
			...lines.map(({ role, ...line }, i): ConversationMessage => ({
				...line,
				id: `voice-${now}-${i}`,
				type: role === 'user' ? 'user' : 'tutor',
				originalLanguage: 'ar',
				timestamp: new Date()
			}))
		];
	}

	async function startScenario(scenario: TutorScenario) {
		const dialog = scenario.dialogs[selectedDialect];
		if (!dialog) return;

		const loadVoice = voiceScript(scenario);
		if (loadVoice) {
			if (!hasActiveSubscription && freeScenario && freeScenario !== `${selectedDialect}/scenario-${scenario.id}`) {
				openPaywallModal();
				return;
			}
			// If it can't be loaded, the written version still works.
			const script = await loadVoice().catch(() => null);
			if (script) {
				trackEvent('tutor_scenario_started', { scenario_id: scenario.id, dialect: selectedDialect, format: 'voice' });
				voiceScenario = { script, title: scenario.title };
				return;
			}
		}

		trackEvent('tutor_scenario_started', { scenario_id: scenario.id, dialect: selectedDialect });
		activeScenarioContext = scenario;
		scenarioPhase = 'learn';
		chatMinimized = false;
		currentVocabIndex = 0;
		vocabAttempts = 0;
		vocabResult = null;
		scenarioVocab = [];
		currentHints = [];
		missionsDone = [];
		fetchScenarioVocab();
	}

	// Fetch the AI-generated vocab list the learner repeats before the roleplay.
	async function fetchScenarioVocab() {
		if (!activeScenarioContext) return;
		const dialog = activeScenarioContext.dialogs[selectedDialect];
		if (!dialog) return;

		isLoadingVocab = true;
		vocabError = null;
		trackEvent('scenario_vocab_started', {
			scenario_id: activeScenarioContext.id,
			dialect: selectedDialect
		});

		try {
			const r = await fetch('/api/scenario-intro', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ variety: selectedVariety, 
					dialect: selectedDialect,
					scenarioTitle: activeScenarioContext.title,
					scenarioDescription: activeScenarioContext.description,
					lines: dialog.lines,
					proficiencyLevel: data.user?.proficiency_level || 'A1'
				})
			});
			if (!r.ok) throw new Error('Failed to load vocab');
			const d = await r.json();
			const words = Array.isArray(d.vocab) ? d.vocab : [];
			const sentences = Array.isArray(d.sentences) ? d.sentences : [];
			// Words first, then practice sentences that build on them.
			scenarioVocab = [
				...words.map((w: Omit<ScenarioVocabItem, 'kind'>) => ({ ...w, kind: 'word' as const })),
				...sentences.map((s: Omit<ScenarioVocabItem, 'kind'>) => ({
					...s,
					kind: 'sentence' as const
				}))
			];
			if (scenarioVocab.length === 0) {
				// Nothing to teach — go straight into the conversation.
				beginPracticePhase();
			}
		} catch (e) {
			console.error('Scenario vocab error:', e);
			vocabError = "Couldn't load the vocabulary. Retry, or skip straight to the conversation.";
		} finally {
			isLoadingVocab = false;
		}
	}

	// Score the learner's spoken attempt at the current vocab word.
	function scoreLearnAttempt(transcript: string) {
		if (!currentVocabItem) return;
		const similarity = calculateWordSimilarity(transcript, currentVocabItem.arabic);
		const passed = similarity >= PRONUNCIATION_THRESHOLD;
		vocabAttempts += 1;
		vocabResult = { similarity, passed };
		trackEvent('scenario_vocab_attempt', {
			similarity,
			passed,
			word_index: currentVocabIndex,
			dialect: selectedDialect
		});
	}

	// Move to the next vocab word, or start the conversation after the last one.
	function advanceVocab() {
		if (trialActive && !consumeFreeStep()) return;

		if (currentVocabIndex < scenarioVocab.length - 1) {
			currentVocabIndex += 1;
			vocabAttempts = 0;
			vocabResult = null;
		} else {
			beginPracticePhase();
		}
	}

	function skipVocabWord() {
		trackEvent('scenario_vocab_skipped', {
			word_index: currentVocabIndex,
			dialect: selectedDialect
		});
		advanceVocab();
	}

	// Transition out of the Learn phase into the existing guided conversation.
	function beginPracticePhase() {
		scenarioPhase = 'practice';
		hintsVisible = true;
		currentHints = [];
		missionsDone = [];
		trackEvent('scenario_practice_started', {
			scenario_id: activeScenarioContext?.id,
			dialect: selectedDialect
		});

		const dialog = activeScenarioContext?.dialogs[selectedDialect];
		if (!dialog) return;

		// Seed the very first hint from the hardcoded scenario data: the first
		// student line. After the student records and the AI replies, subsequent
		// hints are generated dynamically based on the AI's response.
		const firstStudentLine = dialog.lines.find((l) => l.speaker === 'student');
		if (firstStudentLine) {
			currentHints = [
				{
					arabic: firstStudentLine.arabic,
					arabicTashkeel: firstStudentLine.arabicTashkeel,
					transliteration: firstStudentLine.transliteration,
					english: firstStudentLine.english
				}
			];
		}

		// If the scenario opens with the other party speaking, seed the conversation
		// with that line so the user has something to respond to.
		if (dialog.lines[0]?.speaker === 'other') {
			const opening = dialog.lines[0];
			const seededMsg: ConversationMessage = {
				id: 'scenario-seed-' + Date.now(),
				type: 'tutor',
				arabic: opening.arabic,
				arabicTashkeel: opening.arabicTashkeel,
				english: opening.english,
				transliteration: opening.transliteration,
				timestamp: new Date()
			};
			conversation = [...conversation, seededMsg];
			if (autoPlayAudio) {
				setTimeout(() => {
					playTutorAudio(opening.arabicTashkeel, selectedDialect, seededMsg.id);
				}, 400);
			}
		}
	}

	function exitScenario() {
		trackEvent('tutor_scenario_exited', {
			scenario_id: activeScenarioContext?.id,
			dialect: selectedDialect
		});
		activeScenarioContext = null;
		scenarioPhase = null;
		scenarioVocab = [];
		currentVocabIndex = 0;
		vocabAttempts = 0;
		vocabResult = null;
		isLoadingVocab = false;
		vocabError = null;
		currentHints = [];
		missionsDone = [];
		isLoadingHint = false;
	}

	function toggleHints() {
		hintsVisible = !hintsVisible;
		trackEvent('tutor_hints_toggled', { visible: hintsVisible });
		// Hints aren't fetched while hidden, so catch up when they're shown again.
		if (
			hintsVisible &&
			currentHints.length === 0 &&
			!isLoadingHint &&
			conversation.some((m) => m.type === 'tutor')
		) {
			fetchNextHint();
		}
	}

	function buildScenarioPrimer(): { role: 'user' | 'assistant'; content: string }[] {
		if (!activeScenarioContext || !activeScenarioDialog) return [];
		const role = activeScenarioDialog.otherRoleEnglish;
		return [
			{
				role: 'user',
				content: `Let's roleplay this scenario: "${activeScenarioContext.title}". You play the role of ${role}. Reply in character, short and natural, in ${selectedDialect}. Keep it beginner-friendly.`
			},
			{
				role: 'assistant',
				content: `Okay, I'll play ${role}. Go ahead.`
			}
		];
	}

	async function fetchNextHint() {
		isLoadingHint = true;
		try {
			const history = conversation
				.filter((m) => m.type === 'user' || m.type === 'tutor')
				.map((m) => ({
					role: m.type === 'user' ? ('user' as const) : ('assistant' as const),
					content: m.arabic || m.english || ''
				}))
				.slice(-20);

			const body: Record<string, unknown> = {
				dialect: selectedDialect,
				conversation: history,
				proficiencyLevel: data.user?.proficiency_level || 'A1'
			};
			if (activeScenarioContext && activeScenarioDialog) {
				body.scenarioTitle = activeScenarioContext.title;
				body.scenarioDescription = activeScenarioContext.description;
				body.otherRole = activeScenarioDialog.otherRoleEnglish;
				body.goals = scenarioMissions.filter((_, i) => !missionsDone.includes(i));
			}

			const res = await fetch('/api/tutor-hint', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ ...body, variety: selectedVariety })
			});
			if (!res.ok) throw new Error('Failed to fetch hint');
			const json = await res.json();
			currentHints = Array.isArray(json.suggestions) ? json.suggestions : [];
		} catch (e) {
			console.error('Failed to load hint:', e);
			currentHints = [];
		} finally {
			isLoadingHint = false;
		}
	}
	let recording = $state(false);
	let recordingLanguage = $state<'ar' | 'en'>('ar'); // captured from inputLanguage when recording starts
	let recordingSeconds = $state(0);
	let recordingTimer: ReturnType<typeof setInterval> | null = null;
	let discardRecording = false;
	let mediaRecorder: MediaRecorder | null = $state(null);
	let audioChunks: Blob[] = $state([]);
	// Initialized from a deep-linked past conversation (History) when present,
	// otherwise from the in-memory stores so the chat survives navigation.
	// A class-session chat starts fresh rather than continuing the general chat.
	let conversation: ConversationMessage[] = $state(
		data.classSession
			? []
			: (data.resumeConversation as ConversationMessage[] | null)?.length
			? (data.resumeConversation as ConversationMessage[])
			: (get(tutorConversation) as ConversationMessage[])
	);
	let conversationId: string | null = $state(
		data.classSession ? null : (data.resumeConversationId ?? get(tutorConversationId))
	); // Track conversation ID for memory

	// Keep the stores in sync with local state (browser only; reassignments above trigger this)
	$effect(() => {
		tutorConversation.set(conversation);
		tutorConversationId.set(conversationId);
		tutorSelectedDialect.set(selectedDialect);
	});
	let isSavingConversation = $state(false); // Track when saving/summarizing
	let isProcessing = $state(false);

	// Summary modal state
	interface VocabularyWord {
		arabic: string;
		english: string;
		transliteration: string;
		selected: boolean;
	}
	interface SummaryInsight {
		type: 'weakness' | 'strength' | 'topic_interest' | 'vocabulary_gap';
		content: string;
	}
	let showSummaryModal = $state(false);
	let summaryData = $state<{
		summary: string;
		topics: string[];
		vocabulary: VocabularyWord[];
		insights: SummaryInsight[];
	}>({
		summary: '',
		topics: [],
		vocabulary: [],
		insights: []
	});
	let isSavingSession = $state(false);
	let isTranscribing = $state(false);
	let isGettingResponse = $state(false);
	let transcriptContainer: HTMLDivElement | null = $state(null);
	let transcriptEnd: HTMLDivElement | null = $state(null);

	// Once a session is live the chat takes over the viewport; the back arrow minimizes
	// it to the inline card without ending the session.
	let chatMinimized = $state(false);
	const sessionActive = $derived(
		mode === 'conversation' &&
			(conversation.length > 0 ||
				!!activeScenarioContext ||
				isTranscribing ||
				isGettingResponse ||
				!!chatError)
	);
	const chatFullscreen = $derived(sessionActive && !chatMinimized);

	// Lock the page behind the fullscreen chat so only the transcript scrolls.
	$effect(() => {
		if (!chatFullscreen) return;
		const prev = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		return () => {
			document.body.style.overflow = prev;
		};
	});

	// Practice mode state
	interface PracticeSentence {
		id: string;
		storyId: number;
		storyTitle: string;
		arabic: string;
		english: string;
		transliteration: string;
		dialect: string;
	}

	interface PracticeResult {
		transcribedText: string;
		expectedText: string;
		similarity: number;
		feedback: string;
	}

	let practiceIndex = $state(0);
	let practiceResult = $state<PracticeResult | null>(null);
	let isPracticeRecording = $state(false);
	let isPracticeProcessing = $state(false);

	// Filter practice sentences by selected dialect
	let filteredPracticeSentences = $derived(
		(data.practiceSentences || []).filter((s: PracticeSentence) => s.dialect === selectedDialect)
	);

	let currentPracticeSentence = $derived(filteredPracticeSentences[practiceIndex] || null);

	function nextPracticeSentence() {
		if (practiceIndex < filteredPracticeSentences.length - 1) {
			practiceIndex++;
			practiceResult = null;
			trackEvent('tutor_practice_navigated', { direction: 'next' });
		}
	}

	function prevPracticeSentence() {
		if (practiceIndex > 0) {
			practiceIndex--;
			practiceResult = null;
			trackEvent('tutor_practice_navigated', { direction: 'previous' });
		}
	}

	function shufflePracticeSentences() {
		practiceIndex = Math.floor(Math.random() * filteredPracticeSentences.length);
		practiceResult = null;
		trackEvent('tutor_practice_sentence_shuffled');
	}

	// Calculate text similarity (simple word-level comparison)
	function calculateSimilarity(transcribed: string, expected: string): number {
		const normalizeArabic = (text: string) => {
			return text
				.replace(/[\u064B-\u0652]/g, '') // Remove tashkeel/diacritics
				.replace(/[،.؟!,?]/g, '') // Remove punctuation
				.trim()
				.toLowerCase();
		};

		const t = normalizeArabic(transcribed);
		const e = normalizeArabic(expected);

		if (t === e) return 100;
		if (!t || !e) return 0;

		const tWords = t.split(/\s+/);
		const eWords = e.split(/\s+/);

		let matchCount = 0;
		for (const word of tWords) {
			if (eWords.includes(word)) {
				matchCount++;
			}
		}

		return Math.round((matchCount / Math.max(tWords.length, eWords.length)) * 100);
	}

	async function startPracticeRecording() {
		if (!hasActiveSubscription) {
			openPaywallModal();
			return;
		}

		try {
			const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
			mediaRecorder = new MediaRecorder(stream);

			mediaRecorder.ondataavailable = (event: BlobEvent) => {
				if (event.data.size > 0) {
					audioChunks.push(event.data);
				}
			};

			mediaRecorder.onstop = async () => {
				await processPracticeRecording();
				stream.getTracks().forEach((track) => track.stop());
			};

			mediaRecorder.start();
			isPracticeRecording = true;
			audioChunks = [];
			practiceResult = null;
			trackEvent('tutor_practice_recording_started', { dialect: selectedDialect });
		} catch (error) {
			console.error('Error starting practice recording:', error);
		}
	}

	function stopPracticeRecording() {
		if (mediaRecorder && mediaRecorder.state !== 'inactive') {
			mediaRecorder.stop();
			isPracticeRecording = false;
		}
	}

	async function processPracticeRecording() {
		if (audioChunks.length === 0 || !currentPracticeSentence) return;

		isPracticeProcessing = true;

		try {
			const blob = new Blob(audioChunks, { type: 'audio/webm' });
			const file = new File([blob], 'recording.webm', { type: 'audio/webm' });
			const formData = new FormData();
			formData.append('audio', file);
			formData.append('language', 'ar'); // Always Arabic for practice
			formData.append('dialect', selectedDialect); // Send dialect for Chirp 3
			formData.append('expectedText', currentPracticeSentence.arabic);

			const transcriptionResponse = await fetch('/api/speech-to-text', {
				method: 'POST',
				body: formData
			});

			if (!transcriptionResponse.ok) {
				throw new Error('Transcription failed');
			}

			const transcriptionData = await transcriptionResponse.json();
			const transcribedText = transcriptionData.text?.trim() || '';

			if (!transcribedText) {
				throw new Error('No speech detected. Please try speaking more clearly.');
			}

			const similarity = calculateSimilarity(transcribedText, currentPracticeSentence.arabic);

			let feedback = '';
			if (similarity >= 90) {
				feedback = 'Excellent! Your pronunciation was very close to the original.';
			} else if (similarity >= 70) {
				feedback = 'Good job! Most words were recognized correctly.';
			} else if (similarity >= 50) {
				feedback = 'Keep practicing! Try listening to the sentence again and focus on each word.';
			} else {
				feedback = 'Try again. Listen carefully to the pronunciation and speak more slowly.';
			}

			practiceResult = {
				transcribedText,
				expectedText: currentPracticeSentence.arabic,
				similarity,
				feedback
			};
			trackEvent('tutor_practice_submitted', {
				similarity,
				correct: similarity >= 70,
				dialect: selectedDialect
			});
		} catch (error) {
			console.error('Error processing practice recording:', error);
			const errorMessage =
				error instanceof Error ? error.message : 'Failed to process your recording';
			practiceResult = {
				transcribedText: '',
				expectedText: currentPracticeSentence?.arabic || '',
				similarity: 0,
				feedback: errorMessage
			};
		} finally {
			isPracticeProcessing = false;
		}
	}

	function togglePracticeRecording() {
		if (isPracticeRecording) {
			stopPracticeRecording();
		} else {
			startPracticeRecording();
		}
	}

	// Dialect Comparison State
	let isComparisonModalOpen = $state(false);
	let comparisonData = $state<DialectComparisonSchema | null>(null);
	let isComparing = $state(false);
	let comparisonText = $state('');
	let comparisonEnglish = $state('');
	let comparisonError = $state<string | null>(null);

	async function compareDialects(text: string, english?: string, transliteration?: string) {
		trackEvent('tutor_dialect_comparison_opened', { dialect: selectedDialect });
		isComparing = true;
		isComparisonModalOpen = true;
		comparisonData = null;
		comparisonText = text;
		comparisonEnglish = english || '';
		comparisonError = null;

		try {
			const res = await fetch('/api/compare-dialects', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					text,
					currentDialect: selectedDialect,
					transliteration,
					english: english || ''
				})
			});

			if (res.ok) {
				comparisonData = await res.json();
			} else {
				const errorData = await res.json().catch(() => ({ message: 'Failed to compare dialects' }));
				comparisonError = errorData.message || 'Failed to compare dialects. Please try again.';
			}
		} catch (e) {
			comparisonError =
				e instanceof Error ? e.message : 'An unexpected error occurred. Please try again.';
		} finally {
			isComparing = false;
		}
	}

	function closeComparisonModal() {
		isComparisonModalOpen = false;
	}

	async function setDialect(dialect: string, variety?: string) {
		// Summarize current conversation before switching dialects
		if (conversationId && conversation.length >= 4) {
			try {
				await fetch('/api/tutor-summarize', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						conversationId,
						dialect: selectedDialect
					})
				});
			} catch (e) {
				console.error('Failed to summarize conversation:', e);
			}
		}

		trackEvent('tutor_dialect_changed', { dialect, variety: variety ?? null });
		selectedDialect = dialect as Dialect;
		selectedVariety = variety ?? defaultVariety(dialect);
		conversation = [];
		conversationId = null; // Reset for new dialect
		exitScenario();
	}

	async function startRecording(language: 'ar' | 'en') {
		if (!canSpeak) {
			openPaywallModal();
			return;
		}
		chatMinimized = false;

		chatError = null;

		try {
			recordingLanguage = language;
			const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
			mediaRecorder = new MediaRecorder(stream);

			mediaRecorder.ondataavailable = (event: BlobEvent) => {
				if (event.data.size > 0) {
					audioChunks.push(event.data);
				}
			};

			mediaRecorder.onstop = async () => {
				stream.getTracks().forEach((track) => track.stop());
				if (discardRecording) {
					discardRecording = false;
					audioChunks = [];
				} else {
					await processRecording();
				}
			};

			mediaRecorder.start();
			recording = true;
			audioChunks = [];
			recordingSeconds = 0;
			recordingTimer = setInterval(() => recordingSeconds++, 1000);
			trackEvent('tutor_message_sent', { method: 'voice', language, dialect: selectedDialect });
		} catch (error) {
			console.error('Error starting recording:', error);
			recording = false;
			chatError = {
				message: "Couldn't access your microphone. Check browser permissions and try again.",
				retry: null
			};
		}
	}

	function stopRecording() {
		if (mediaRecorder && mediaRecorder.state !== 'inactive') {
			mediaRecorder.stop();
			recording = false;
		}
		if (recordingTimer) {
			clearInterval(recordingTimer);
			recordingTimer = null;
		}
	}

	function cancelRecording() {
		discardRecording = true;
		stopRecording();
	}

	function formatRecordingTime(seconds: number): string {
		const m = Math.floor(seconds / 60);
		const s = String(seconds % 60).padStart(2, '0');
		return `${m}:${s}`;
	}

	async function processRecording() {
		if (audioChunks.length === 0) return;

		isProcessing = true;
		isTranscribing = true;
		chatError = null;

		try {
			const blob = new Blob(audioChunks, { type: 'audio/webm' });
			const file = new File([blob], 'recording.webm', { type: 'audio/webm' });
			const formData = new FormData();
			formData.append('audio', file);
			formData.append('language', recordingLanguage);
			formData.append('dialect', selectedDialect); // Send dialect for Chirp 3

			const transcriptionResponse = await fetch('/api/speech-to-text', {
				method: 'POST',
				body: formData
			});

			if (!transcriptionResponse.ok) {
				throw new Error('Transcription failed');
			}

			const transcriptionData = await transcriptionResponse.json();
			const userMessage = transcriptionData.text?.trim();

			if (!userMessage) {
				throw new Error('No text transcribed');
			}

			isTranscribing = false;
			if (scenarioPhase === 'learn') {
				scoreLearnAttempt(userMessage);
			} else {
				await sendUserMessage(userMessage, recordingLanguage);
			}
		} catch (error) {
			console.error('Error processing recording:', error);
			const noSpeech = error instanceof Error && error.message === 'No text transcribed';
			chatError = noSpeech
				? {
						message: 'No speech detected — try recording again, a little closer to the mic.',
						retry: null
					}
				: {
						message: "Couldn't process your recording.",
						retry: () => {
							chatError = null;
							processRecording();
						}
					};
		} finally {
			isProcessing = false;
			isTranscribing = false;
		}
	}

	// Shared pipeline for a user turn — used by both voice (after transcription)
	// and typed text. Translates the message, gets the tutor reply, plays audio,
	// and generates the next hint.
	async function requestTutorReply(
		userMessage: string,
		conversationHistory: { role: 'user' | 'assistant'; content: string }[],
		userMessageId: string
	) {
		isGettingResponse = true;
		currentHints = [];
		try {
			const r = await fetch('/api/tutor-chat', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ variety: selectedVariety, 
					message: userMessage,
					dialect: selectedDialect,
					conversation: conversationHistory,
					conversationId: conversationId,
					proficiencyLevel: data.user?.proficiency_level || 'A1',
					sessionId: data.classSession?.id,
					// One call checks the student's message and replies (recasting any mistake).
					analyzeUserMessage: true,
					...(scenarioMissions.length ? { missions: scenarioMissions } : {})
				})
			});
			if (!r.ok) throw new Error('Failed to get tutor response');
			const tutorData = await r.json();

			const checked = tutorData.userMessage;
			if (checked?.arabic) {
				conversation = conversation.map((msg) =>
					msg.id === userMessageId
						? {
								...msg,
								arabic: checked.arabic,
								english: checked.english,
								transliteration: checked.transliteration,
								wordAlignments: checked.wordAlignments || [],
								feedback: checked.feedback || '',
								suggestedSentence: checked.suggestedSentence || null
							}
						: msg
				);
			}
			if (Array.isArray(tutorData.missionsDone)) {
				const wasComplete = missionsComplete;
				missionsDone = [...new Set([...missionsDone, ...tutorData.missionsDone])];
				if (!wasComplete && missionsComplete) {
					trackEvent('tutor_scenario_missions_completed', {
						scenario_id: activeScenarioContext?.id,
						dialect: selectedDialect
					});
				}
			}

			if (tutorData.conversationId && !conversationId) {
				conversationId = tutorData.conversationId;
			}
			const tutorMsg: ConversationMessage = {
				id: (Date.now() + 1).toString(),
				type: 'tutor',
				arabic: tutorData.arabic,
				arabicTashkeel: tutorData.arabicTashkeel,
				english: tutorData.english,
				transliteration: tutorData.transliteration,
				wordAlignments: tutorData.wordAlignments || [],
				timestamp: new Date()
			};
			conversation = [...conversation, tutorMsg];
			isGettingResponse = false;
			scrollToMessage(tutorMsg.id);
			if (hintsVisible) {
				fetchNextHint();
			}

			if (tutorData.arabic && autoPlayAudio) {
				setTimeout(async () => {
					await playTutorAudio(tutorData.arabicTashkeel || tutorData.arabic, selectedDialect, tutorMsg.id);
				}, 300);
			}
		} catch (e) {
			console.error('Tutor chat error:', e);
			isGettingResponse = false;
			chatError = {
				message: "The tutor couldn't respond.",
				retry: () => {
					chatError = null;
					requestTutorReply(userMessage, conversationHistory, userMessageId);
				}
			};
		}
	}

	async function sendUserMessage(userMessage: string, language: 'ar' | 'en') {
		chatError = null;

		// Build history before adding the new user message
		const recentHistory = conversation
			.filter((msg) => msg.type === 'user' || msg.type === 'tutor')
			.map((msg) => {
				if (msg.type === 'user') {
					return {
						role: 'user' as const,
						content: msg.originalLanguage === 'ar' ? msg.arabic || '' : msg.english || ''
					};
				} else {
					return {
						role: 'assistant' as const,
						content: msg.arabic || ''
					};
				}
			})
			.slice(-20);
		// Prepend a roleplay primer if the user is in a guided scenario so the AI
		// stays in character. The primer is never displayed in the UI.
		const conversationHistory = [...buildScenarioPrimer(), ...recentHistory];

		// Show optimistic user message immediately with the raw input
		const optimisticId = Date.now().toString();
		const optimisticMsg: ConversationMessage = {
			id: optimisticId,
			type: 'user',
			arabic: userMessage,
			english: '',
			transliteration: '',
			wordAlignments: [],
			feedback: '',
			suggestedSentence: null,
			originalLanguage: language,
			timestamp: new Date(),
			showFeedback: true,
			showBreakdown: false
		};
		conversation = [...conversation, optimisticMsg];
		scrollToBottom();

		// The reply also carries the checked/translated version of this message,
		// which replaces the optimistic bubble's raw text when it arrives.
		await requestTutorReply(userMessage, conversationHistory, optimisticId);
	}

	// ── Composer input (voice or text, shared language toggle) ────────────────
	let inputMode = $state<'voice' | 'text'>('voice');
	let keyboard = $state<'virtual' | 'physical'>('virtual');
	let typedValue = $state('');
	let inputLanguage = $state<'ar' | 'en'>('ar');
	let keyboardContainer: HTMLDivElement | null = $state(null);

	function setInputMode(m: 'voice' | 'text') {
		inputMode = m;
		if (m === 'text' && keyboard === 'virtual') {
			requestAnimationFrame(() => updateKeyboardStyle());
		}
	}

	function toggleKeyboard() {
		keyboard = keyboard === 'virtual' ? 'physical' : 'virtual';
		if (keyboard === 'virtual') {
			requestAnimationFrame(() => updateKeyboardStyle());
		}
	}

	function onRegularKeyboard(e: any) {
		typedValue = e?.target?.value ?? '';
	}

	// Read the current text from whichever input is active (the custom
	// <arabic-keyboard> element exposes getTextAreaValue()/resetValue()).
	function getTypedValue(): string {
		if (keyboard === 'virtual' && keyboardContainer) {
			const el = keyboardContainer.querySelector('arabic-keyboard') as any;
			if (el && typeof el.getTextAreaValue === 'function') {
				return el.getTextAreaValue() || '';
			}
		}
		return typedValue;
	}

	function resetTypedInput() {
		typedValue = '';
		if (keyboardContainer) {
			const el = keyboardContainer.querySelector('arabic-keyboard') as any;
			if (el && typeof el.resetValue === 'function') {
				el.resetValue();
			}
		}
	}

	async function sendTypedMessage() {
		if (!hasActiveSubscription) {
			openPaywallModal();
			return;
		}
		const text = getTypedValue().trim();
		if (!text || isProcessing) return;
		chatMinimized = false;

		isProcessing = true;
		resetTypedInput();
		trackEvent('tutor_message_sent', {
			method: 'text',
			language: inputLanguage,
			dialect: selectedDialect
		});
		try {
			await sendUserMessage(text, inputLanguage);
		} finally {
			isProcessing = false;
		}
	}

	// Pre-fill the composer with a suggestion so the user can tweak it before sending.
	function useHintInComposer(hint: HintData) {
		trackEvent('tutor_hint_used', { dialect: selectedDialect });
		inputMode = 'text';
		keyboard = 'physical';
		inputLanguage = 'ar';
		typedValue = hint.arabic;
	}

	// Tap-to-say: send a suggestion as the student's reply.
	async function sendHint(hint: HintData) {
		if (!hasActiveSubscription) {
			openPaywallModal();
			return;
		}
		if (isProcessing || isGettingResponse) return;
		// A suggestion with a blank ("My name is ___") needs filling in first.
		if (hint.arabic.includes('___')) {
			useHintInComposer(hint);
			return;
		}
		trackEvent('tutor_hint_sent', { dialect: selectedDialect });
		isProcessing = true;
		try {
			await sendUserMessage(hint.arabic, 'ar');
		} finally {
			isProcessing = false;
		}
	}

	// scrollIntoView scrolls the nearest scrollable ancestor: the transcript in fullscreen,
	// the page otherwise. Scroll-margin classes keep targets clear of the sticky
	// header and composer in the inline card.
	function scrollToBottom() {
		setTimeout(() => {
			transcriptEnd?.scrollIntoView({ behavior: 'smooth', block: 'end' });
		}, 100);
	}

	// Scroll the *top* of a message into view so long replies are read from the start.
	function scrollToMessage(id: string) {
		setTimeout(() => {
			const el = transcriptContainer?.querySelector<HTMLElement>(`[data-mid="${id}"]`);
			if (el) {
				el.scrollIntoView({ behavior: 'smooth', block: 'start' });
			} else {
				transcriptEnd?.scrollIntoView({ behavior: 'smooth', block: 'end' });
			}
		}, 100);
	}

	function toggleRecording() {
		if (!hasActiveSubscription && !recording) {
			openPaywallModal();
			return;
		}

		if (recording) {
			stopRecording();
		} else {
			startRecording(inputLanguage);
		}
	}

	// Learn-phase record control: always Arabic, and clear the previous score so
	// the UI returns to its "now you try" state for a fresh attempt.
	function toggleLearnRecording() {
		if (!canSpeak && !recording) {
			openPaywallModal();
			return;
		}

		if (recording) {
			stopRecording();
		} else {
			vocabResult = null;
			startRecording('ar');
		}
	}

	async function clearConversation() {
		// Show summary if we have any messages at all
		if (conversation.length >= 2) {
			isSavingConversation = true;

			// Extract vocabulary directly from local conversation (more reliable!)
			const localVocabulary: VocabularyWord[] = [];
			for (const msg of conversation) {
				if (msg.type === 'tutor' && msg.arabic && msg.english && msg.transliteration) {
					localVocabulary.push({
						arabic: msg.arabic,
						english: msg.english,
						transliteration: msg.transliteration,
						selected: true
					});
				}
			}

			// Build conversation text for AI summary
			const conversationText = conversation
				.map((msg) => {
					const role = msg.type === 'user' ? 'Student' : 'Tutor';
					return `${role}: ${msg.arabic || ''} (${msg.english || ''})`;
				})
				.join('\n');

			try {
				// Call summarize API for topics/insights only if we have a conversationId
				let aiSummary = '';
				let aiTopics: string[] = [];
				let aiInsights: SummaryInsight[] = [];

				if (conversationId) {
					const response = await fetch('/api/tutor-summarize', {
						method: 'POST',
						headers: { 'Content-Type': 'application/json' },
						body: JSON.stringify({
							conversationId,
							dialect: selectedDialect
						})
					});

					if (response.ok) {
						const data = await response.json();
						aiSummary = data.summary || '';
						aiTopics = data.topics || [];
						aiInsights = data.insights || [];
					}
				}

				// Use local vocabulary (guaranteed correct) + AI summary/topics
				summaryData = {
					summary:
						aiSummary ||
						`Practiced ${
							selectedDialect === 'egyptian-arabic'
								? 'Egyptian Arabic'
								: selectedDialect === 'fusha'
									? 'Modern Standard Arabic'
									: 'Arabic'
						} conversation`,
					topics: aiTopics.length > 0 ? aiTopics : ['conversation practice'],
					vocabulary: localVocabulary,
					insights: aiInsights
				};
				showSummaryModal = true;
			} catch (e) {
				console.error('Failed to summarize conversation:', e);
				// Still show modal with local data
				summaryData = {
					summary: 'Conversation practice session',
					topics: ['conversation practice'],
					vocabulary: localVocabulary,
					insights: []
				};
				showSummaryModal = true;
			} finally {
				isSavingConversation = false;
			}
		} else {
			// Less than 2 messages, just clear
			actuallyCloseConversation();
		}
	}

	function actuallyCloseConversation() {
		conversation = [];
		conversationId = null;
		showSummaryModal = false;
		summaryData = { summary: '', topics: [], vocabulary: [], insights: [] };
		exitScenario();
		currentHints = [];
	}

	function closeSummaryModal() {
		showSummaryModal = false;
		actuallyCloseConversation();
	}

	function discardConversation() {
		if (confirm('Discard this conversation without saving?')) {
			trackEvent('tutor_conversation_discarded', {
				message_count: conversation.length,
				dialect: selectedDialect
			});
			actuallyCloseConversation();
		}
	}

	async function saveSummaryAndWords(selectedWords: VocabularyWord[]) {
		isSavingSession = true;
		trackEvent('tutor_conversation_ended_saved', {
			dialect: selectedDialect,
			saved_words_count: selectedWords.length
		});
		try {
			const response = await fetch('/api/tutor-save-session', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					conversationId,
					dialect: selectedDialect,
					summary: summaryData.summary,
					topics: summaryData.topics,
					arabicWords: summaryData.vocabulary.map((v) => v.arabic),
					selectedWords: selectedWords,
					insights: summaryData.insights
				})
			});

			if (response.ok) {
				const result = await response.json();
				console.log('Session saved:', result);
				// Could show a toast notification here
			}
		} catch (e) {
			console.error('Failed to save session:', e);
		} finally {
			isSavingSession = false;
			actuallyCloseConversation();
		}
	}

	async function playTutorAudio(text: string, dialect: Dialect, messageId?: string) {
		trackEvent('tutor_audio_played', { dialect, auto_play: autoPlayAudio });
		try {
			const res = await fetch('/api/text-to-speech', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({ variety: selectedVariety,  text, dialect })
			});

			if (!res.ok) {
				throw new Error(`TTS request failed: ${res.statusText}`);
			}

			const audioBlob = await res.blob();
			const audioUrl = URL.createObjectURL(audioBlob);
			const audio = new Audio(audioUrl);

			audio.addEventListener('ended', () => {
				URL.revokeObjectURL(audioUrl);
				if (playingMessageId === messageId) playingMessageId = null;
			});

			playingMessageId = messageId ?? null;
			await audio.play();
		} catch (error) {
			console.error('Failed to play tutor audio:', error);
			playingMessageId = null;
			chatError = {
				message:
					"Couldn't play the tutor's audio — tap the speaker button on the message to hear it.",
				retry: null
			};
		}
	}

	function toggleMessageVisibility(messageId: string, field: 'showFeedback' | 'showBreakdown') {
		conversation = conversation.map((msg) =>
			msg.id === messageId ? { ...msg, [field]: !msg[field] } : msg
		);
	}
</script>

<PaywallModal source="tutor" isOpen={isModalOpen} {handleCloseModal}></PaywallModal>

<DefinitionModal
	activeWordObj={activeWord || { english: '', isLoading: false, description: '' }}
	isModalOpen={isDefinitionModalOpen}
	closeModal={closeDefinitionModal}
	dialect={selectedDialect}
/>

<ConversationSummaryModal
	isOpen={showSummaryModal}
	summary={summaryData.summary}
	topics={summaryData.topics}
	vocabulary={summaryData.vocabulary}
	dialect={selectedDialect}
	onClose={closeSummaryModal}
	onSave={saveSummaryAndWords}
	isSaving={isSavingSession}
/>

<DialectComparisonModal
	isOpen={isComparisonModalOpen}
	closeModal={closeComparisonModal}
	originalText={comparisonText}
	originalEnglish={comparisonEnglish}
	{comparisonData}
	isLoading={isComparing}
	error={comparisonError}
	currentDialect={selectedDialect}
/>

<Modal
	isOpen={showCustomScenarioModal}
	handleCloseModal={() => (showCustomScenarioModal = false)}
	width="min(90%, 480px)"
>
	<div class="p-6">
		<h2 class="mb-1 flex items-center gap-2 text-lg font-bold text-text-300">
			<span>✨</span> Create your own scenario
		</h2>
		<p class="mb-4 text-sm leading-relaxed text-text-200">
			Describe what you'd like to talk about. Your tutor will teach you the key words and sentences
			first, then practise the conversation with you.
		</p>
		<textarea
			bind:value={customScenarioText}
			rows="3"
			placeholder="e.g., Ordering coffee and asking for the wifi password"
			onkeydown={(e) => {
				if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') createCustomScenario();
			}}
			class="focus:ring-tile-600/50 block w-full resize-none rounded-xl border-2 border-tile-500 bg-tile-200 p-3 text-base text-text-300 transition-all placeholder:text-text-100 focus:border-tile-700 focus:outline-none focus:ring-2"
		></textarea>
		<div class="mt-4 flex justify-end gap-2">
			<button
				type="button"
				onclick={() => {
					showCustomScenarioModal = false;
					customScenarioText = '';
				}}
				class="rounded-xl bg-tile-500 px-4 py-2 font-medium text-text-300 transition-colors hover:bg-tile-600"
				>Cancel</button
			>
			<button
				type="button"
				onclick={createCustomScenario}
				disabled={!customScenarioText.trim()}
				class="rounded-xl bg-emerald-600 px-5 py-2 font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
				>Start →</button
			>
		</div>
	</div>
</Modal>

{#if voiceScenario}
	<VoiceScenario {...voiceScenario} onStep={voiceScenarioStep} onClose={closeVoiceScenario} />
{/if}

<section class="min-h-screen bg-tile-200">
	<!-- Compact header: title + dialect picker -->
	<header class="border-b border-tile-600 py-3 sm:py-5">
		<div
			class="mx-auto flex max-w-5xl flex-col gap-3 px-3 sm:flex-row sm:items-center sm:justify-between sm:px-6"
		>
			<div class="flex min-w-0 items-center gap-3">
				<span class="text-3xl">🎓</span>
				<div class="min-w-0">
					<h1 class="text-xl font-bold leading-tight text-text-300 sm:text-2xl">AI Arabic Tutor</h1>
					{#if data.classSession}
						<p class="text-xs text-text-200 sm:text-sm">
							Practising {data.classSession.solo ? 'your notes' : 'your class'}: <strong class="text-text-300">{data.classSession.title}</strong> ·
							<a
								class="underline"
								href={data.classSession.assignmentId
									? resolve('/assignments/[id]', { id: data.classSession.assignmentId })
									: data.classSession.solo
										? resolve('/notes/[id]', { id: data.classSession.id })
										: resolve('/notes/class/[id]', { id: data.classSession.id })}
							>
								{data.classSession.assignmentId ? 'Back to the assignment' : data.classSession.solo ? 'Back to your notes' : 'Back to the lesson sheet'}
							</a>
						</p>
					{:else}
						<p class="text-xs text-text-200 sm:text-sm">
							Real conversations in your dialect, with instant feedback.
						</p>
					{/if}
				</div>
			</div>

			<div class="flex shrink-0 flex-wrap items-center gap-2">
				<div class="dial-group" role="group" aria-label="Select dialect" hidden={!!data.classSession}>
					{#each dialectOptions as dialectOption (dialectOption.value)}
						<button
							type="button"
							onclick={() => setDialect(dialectOption.value)}
							title={dialectOption.label}
							aria-pressed={selectedDialect === dialectOption.value}
							class="dial {selectedDialect === dialectOption.value ? 'is-on' : ''}"
							style="--accent:{dialectOption.accent}; --deep:{dialectOption.deep};"
						>
							<span class="dial-flag" aria-hidden="true">{dialectOption.emoji}</span>
							{dialectOption.short}
						</button>
					{/each}
				</div>
				{#if !hasActiveSubscription}
					<button
						onclick={openPaywallModal}
						title="Subscribe to unlock unlimited conversations with your AI tutor"
						class="rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white shadow-md transition-colors hover:bg-amber-700"
					>
						⭐ Unlock
					</button>
				{/if}
			</div>
		</div>
		<!-- Accents get their own row: next to the dialects they squeeze the title off the page. -->
		{#if accentOptions.length}
			<div class="mx-auto mt-3 flex max-w-5xl items-center gap-2 overflow-x-auto px-3 sm:justify-end sm:px-6">
				<span class="shrink-0 text-xs font-semibold text-text-200">Accent</span>
				<div class="dial-group shrink-0" role="group" aria-label="Select accent">
					{#each accentOptions as v (v.key)}
						<button
							type="button"
							onclick={() => v.key !== selectedVariety && setDialect(selectedDialect, v.key)}
							title={v.name}
							aria-pressed={selectedVariety === v.key}
							class="dial {selectedVariety === v.key ? 'is-on' : ''}"
						>
							<span class="dial-flag" aria-hidden="true">{v.flag}</span>
							{v.shortName}
						</button>
					{/each}
				</div>
			</div>
		{/if}
	</header>

	<div class="mx-auto min-h-screen p-4 sm:p-6">
		<!-- Practice Mode Controls -->
		{#if mode === 'practice'}
			<div class="mb-6 overflow-hidden rounded-lg border-2 border-tile-600 bg-tile-400 shadow-lg">
				<div class="border-b border-tile-600 p-4">
					<h3 class="flex items-center gap-2 text-lg font-bold text-text-300">
						<span>📖</span> Practice Controls
					</h3>
				</div>
				<div class="space-y-4 p-4">
					<!-- Navigation -->
					<div class="flex items-center justify-between gap-2">
						<button
							onclick={prevPracticeSentence}
							disabled={practiceIndex === 0}
							class="rounded-lg bg-tile-500 px-3 py-2 text-text-300 transition-colors hover:bg-tile-600 disabled:cursor-not-allowed disabled:opacity-50"
						>
							← Prev
						</button>
						<span class="text-sm text-text-200">
							{practiceIndex + 1} / {filteredPracticeSentences.length}
						</span>
						<button
							onclick={nextPracticeSentence}
							disabled={practiceIndex >= filteredPracticeSentences.length - 1}
							class="rounded-lg bg-tile-500 px-3 py-2 text-text-300 transition-colors hover:bg-tile-600 disabled:cursor-not-allowed disabled:opacity-50"
						>
							Next →
						</button>
					</div>

					<button
						onclick={shufflePracticeSentences}
						class="flex w-full items-center justify-center gap-2 rounded-lg bg-tile-500 px-4 py-2 text-text-300 transition-colors hover:bg-tile-600"
					>
						<span>🎲</span> Random Sentence
					</button>

					<!-- Record Practice Button -->
					<button
						onclick={togglePracticeRecording}
						disabled={isPracticeProcessing ||
							!currentPracticeSentence ||
							(!hasActiveSubscription && !isPracticeRecording)}
						class="flex w-full flex-col items-center gap-3 rounded-xl border-2 p-6 transition-all duration-300 disabled:cursor-not-allowed disabled:opacity-50 {isPracticeRecording
							? 'border-red-500 bg-red-500/20 shadow-lg'
							: 'border-sky-500 bg-sky-500/10 hover:bg-sky-500/20'}"
					>
						<div
							class="flex h-16 w-16 items-center justify-center rounded-full {isPracticeRecording
								? 'bg-red-500/30'
								: 'bg-sky-500/30'}"
						>
							{#if isPracticeRecording}
								<AudioLoading />
							{:else if isPracticeProcessing}
								<svg
									class="h-8 w-8 animate-spin text-sky-500"
									xmlns="http://www.w3.org/2000/svg"
									fill="none"
									viewBox="0 0 24 24"
								>
									<circle
										class="opacity-25"
										cx="12"
										cy="12"
										r="10"
										stroke="currentColor"
										stroke-width="4"
									></circle>
									<path
										class="opacity-75"
										fill="currentColor"
										d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
									></path>
								</svg>
							{:else}
								<RecordButton />
							{/if}
						</div>
						<span class="text-lg font-semibold text-text-300">
							{#if isPracticeRecording}
								Tap to Stop
							{:else if isPracticeProcessing}
								Processing...
							{:else}
								Record Your Voice
							{/if}
						</span>
					</button>

					{#if !hasActiveSubscription}
						<p class="text-center text-sm text-text-200">🔒 Subscribe to practice sentences</p>
					{/if}
				</div>
			</div>
		{/if}

		{#if mode === 'practice'}
			<!-- Practice Mode Content -->
			<div class="overflow-hidden rounded-lg border-2 border-tile-600 bg-tile-400 shadow-lg">
				<div class="border-b border-tile-600 p-4">
					<div class="flex items-center justify-between">
						<h3 class="flex items-center gap-2 text-lg font-bold text-text-300">
							<span>📖</span> Sentence Practice
						</h3>
						{#if currentPracticeSentence}
							<span class="rounded-full bg-tile-500 px-3 py-1 text-xs font-medium text-text-200">
								From: {currentPracticeSentence.storyTitle}
							</span>
						{/if}
					</div>
				</div>

				<div class="p-6">
					{#if filteredPracticeSentences.length === 0}
						<div class="py-12 text-center">
							<div class="mb-4 text-6xl">📚</div>
							<h3 class="mb-2 text-xl font-bold text-text-300">No Practice Sentences Available</h3>
							<p class="mx-auto max-w-md text-text-200">
								There are no sentences available for {selectedDialect === 'egyptian-arabic'
									? 'Egyptian Arabic'
									: selectedDialect === 'fusha'
										? 'Modern Standard Arabic'
										: 'Levantine Arabic'} yet.
							</p>
							<p class="mt-2 text-text-200">
								Try creating some stories first, or switch to a different dialect.
							</p>
						</div>
					{:else if currentPracticeSentence}
						<!-- Current Sentence Card -->
						<div class="space-y-6">
							<!-- Arabic Sentence -->
							<div class="rounded-xl border-2 border-tile-500 bg-tile-300 p-6">
								<div class="mb-4 flex items-start justify-between gap-4">
									<span class="text-sm font-medium text-text-200">Listen & Repeat</span>
									<AudioButton variety={selectedVariety}
										text={currentPracticeSentence.arabic}
										dialect={selectedDialect}
										className="!p-3 !rounded-xl bg-sky-500 hover:bg-sky-600 text-white"
									/>
								</div>
								<p class="text-2xl font-bold leading-relaxed text-text-300 sm:text-3xl" dir="rtl">
									{currentPracticeSentence.arabic}
								</p>
							</div>

							<!-- Transliteration -->
							<div class="rounded-lg border border-tile-500 bg-tile-300 p-4">
								<span class="mb-2 block text-xs font-medium text-text-200">Transliteration</span>
								<p class="text-lg italic text-text-300">
									{currentPracticeSentence.transliteration}
								</p>
							</div>

							<!-- English Translation -->
							<div class="rounded-lg border border-tile-500 bg-tile-300 p-4">
								<span class="mb-2 block text-xs font-medium text-text-200">English</span>
								<p class="text-lg text-text-300">
									{currentPracticeSentence.english}
								</p>
							</div>

							<!-- Practice Result -->
							{#if practiceResult}
								<div
									class="rounded-xl border-2 bg-tile-300 p-6 {practiceResult.similarity >= 70
										? 'border-emerald-500'
										: practiceResult.similarity >= 50
											? 'border-amber-500'
											: 'border-rose-500'}"
								>
									<div class="mb-4 flex items-center justify-between">
										<span class="text-lg font-bold text-text-300">Your Result</span>
										<span
											class="text-2xl font-bold {practiceResult.similarity >= 70
												? 'text-emerald-500'
												: practiceResult.similarity >= 50
													? 'text-amber-500'
													: 'text-rose-500'}"
										>
											{practiceResult.similarity}%
										</span>
									</div>

									{#if practiceResult.transcribedText}
										<div class="mb-4">
											<span class="mb-2 block text-xs font-medium text-text-200"
												>What we heard:</span
											>
											<p class="text-lg text-text-300" dir="rtl">
												{practiceResult.transcribedText}
											</p>
										</div>
									{/if}

									<div
										class="rounded-lg p-4 {practiceResult.similarity >= 70
											? 'bg-emerald-500/10'
											: practiceResult.similarity >= 50
												? 'bg-amber-500/10'
												: 'bg-rose-500/10'}"
									>
										<p class="text-text-300">{practiceResult.feedback}</p>
									</div>

									<button
										onclick={() => (practiceResult = null)}
										class="mt-4 w-full rounded-lg bg-tile-500 px-4 py-2 text-text-300 transition-colors hover:bg-tile-600"
									>
										Try Again
									</button>
								</div>
							{/if}

							<!-- Recording Status -->
							{#if isPracticeRecording}
								<div
									class="animate-pulse rounded-xl border-2 border-red-500/30 bg-red-500/10 p-6 text-center"
								>
									<div class="mb-2 flex items-center justify-center gap-3">
										<div class="h-4 w-4 animate-pulse rounded-full bg-red-500"></div>
										<span class="text-xl font-bold text-text-300">Recording...</span>
									</div>
									<p class="text-text-200">Speak the sentence clearly, then tap to stop</p>
								</div>
							{:else if isPracticeProcessing}
								<div class="rounded-xl border-2 border-sky-500/30 bg-sky-500/10 p-6 text-center">
									<div class="flex items-center justify-center gap-3">
										<svg
											class="h-6 w-6 animate-spin text-sky-500"
											xmlns="http://www.w3.org/2000/svg"
											fill="none"
											viewBox="0 0 24 24"
										>
											<circle
												class="opacity-25"
												cx="12"
												cy="12"
												r="10"
												stroke="currentColor"
												stroke-width="4"
											></circle>
											<path
												class="opacity-75"
												fill="currentColor"
												d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
											></path>
										</svg>
										<span class="text-xl font-bold text-text-300">Processing your recording...</span
										>
									</div>
								</div>
							{/if}
						</div>
					{/if}
				</div>
			</div>
		{:else}
			<!-- Conversation Mode Content. Fullscreen once a session is live; otherwise an
             inline card. No overflow-hidden on the card: it would break the sticky
             header/composer in the inline layout. -->
			<div
				use:fitVisualViewport={chatFullscreen}
				class="bg-tile-400 {chatFullscreen
					? 'fixed inset-0 z-[60] flex h-dvh flex-col'
					: 'rounded-lg border-2 border-tile-600 shadow-lg'}"
			>
				<div
					class="border-b border-tile-600 bg-tile-400 {chatFullscreen
						? 'shrink-0 pt-[env(safe-area-inset-top)]'
						: 'sticky top-0 z-10 rounded-t-lg'}"
				>
					<div
						class="flex flex-wrap items-center justify-between gap-3 p-4 {chatFullscreen
							? 'mx-auto w-full max-w-3xl'
							: ''}"
					>
						<h3 class="flex items-center gap-2 text-lg font-bold text-text-300">
							{#if chatFullscreen}
								<button
									type="button"
									onclick={() => (chatMinimized = true)}
									aria-label="Back"
									title="Back"
									class="-ml-1 flex h-8 w-8 items-center justify-center rounded-md transition-colors hover:bg-tile-500"
									>←</button
								>
							{/if}
							<span>💬</span>
							<span class={chatFullscreen ? 'max-sm:hidden' : ''}>Conversation</span>
						</h3>
						<div class="flex flex-wrap items-center gap-2">
							{#if sessionActive && chatMinimized}
								<button
									type="button"
									onclick={() => (chatMinimized = false)}
									title="Open the conversation fullscreen"
									class="rounded-md bg-tile-500 px-2.5 py-1 text-xs font-medium text-text-300 transition-colors hover:bg-tile-600"
								>
									Expand ⤢
								</button>
							{/if}
							{#if conversation.length > 0}
								<DiacriticsToggle class="!py-1" />
								<div
									class="flex overflow-hidden rounded-md border border-tile-600 text-[10px] font-semibold"
									role="group"
									aria-label="Show or hide translations for all messages"
								>
									<button
										type="button"
										onclick={() => (displayEnglish = !displayEnglish)}
										aria-pressed={displayEnglish}
										title="Show English under every word"
										class="px-2 py-1 transition-colors {displayEnglish
											? 'bg-tile-600 text-text-300'
											: 'bg-tile-300 text-text-200 hover:bg-tile-400'}">EN</button
									>
									<button
										type="button"
										onclick={() => (displayTransliteration = !displayTransliteration)}
										aria-pressed={displayTransliteration}
										title="Show transliteration for every message"
										class="px-2 py-1 transition-colors {displayTransliteration
											? 'bg-tile-600 text-text-300'
											: 'bg-tile-300 text-text-200 hover:bg-tile-400'}">TR</button
									>
									<button
										type="button"
										onclick={() => (displayHint = !displayHint)}
										aria-pressed={displayHint}
										title="Show full translation for every message"
										class="px-2 py-1 transition-colors {displayHint
											? 'bg-tile-600 text-text-300'
											: 'bg-tile-300 text-text-200 hover:bg-tile-400'}">Hint</button
									>
								</div>
							{/if}
							{#if conversation.length > 0 && !activeScenarioContext}
								<button
									type="button"
									onclick={toggleHints}
									class="rounded-md bg-tile-500 px-2.5 py-1 text-xs font-medium text-text-300 transition-colors hover:bg-tile-600"
									aria-pressed={hintsVisible}
									title="Toggle reply suggestions"
								>
									💡 {hintsVisible ? 'Hide hints' : 'Show hints'}
								</button>
							{/if}
							<button
								type="button"
								onclick={toggleAutoPlay}
								aria-pressed={autoPlayAudio}
								title={autoPlayAudio ? 'Auto-play tutor audio: on' : 'Auto-play tutor audio: off'}
								class="rounded-md bg-tile-500 px-2.5 py-1 text-xs font-medium text-text-300 transition-colors hover:bg-tile-600"
							>
								{autoPlayAudio ? '🔊 Auto-play' : '🔇 Muted'}
							</button>
							{#if conversation.length > 0}
								<button
									type="button"
									onclick={clearConversation}
									disabled={isSavingConversation}
									title="End this conversation and save it to your learning profile — your tutor will remember what you discussed"
									class="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-wait disabled:opacity-70"
								>
									{isSavingConversation ? 'Saving…' : '✓ End & Save'}
								</button>
								<button
									type="button"
									onclick={discardConversation}
									title="Discard this conversation without saving"
									class="rounded-md bg-tile-500 px-2.5 py-1 text-xs font-medium text-text-300 transition-colors hover:bg-tile-600"
								>
									Discard
								</button>
							{/if}
						</div>
					</div>

					{#if activeScenarioContext && activeScenarioDialog}
						<div
							class="-mt-1 flex items-center justify-between gap-2 px-4 pb-3 {chatFullscreen
								? 'mx-auto w-full max-w-3xl'
								: ''}"
						>
							<div class="flex min-w-0 items-center gap-2">
								<span class="shrink-0 text-xl">{activeScenarioContext.emoji}</span>
								<div class="min-w-0">
									<p class="truncate text-xs font-semibold text-text-300">
										{scenarioPhase === 'learn' ? 'Learning' : 'Practicing'}: {activeScenarioContext.title}
									</p>
									<p class="truncate text-[11px] text-text-200">
										{scenarioPhase === 'learn'
											? 'New words first, then the conversation'
											: `Tutor is playing: ${activeScenarioDialog.otherRoleEnglish}`}
									</p>
								</div>
							</div>
							<div class="flex shrink-0 items-center gap-1.5">
								{#if scenarioPhase !== 'learn'}
									<button
										type="button"
										onclick={toggleHints}
										class="rounded-md bg-tile-500 px-2 py-1 text-[11px] font-medium text-text-300 transition-colors hover:bg-tile-600"
										aria-pressed={hintsVisible}
									>
										{hintsVisible ? 'Hide hints' : 'Show hints'}
									</button>
								{/if}
								<button
									type="button"
									onclick={exitScenario}
									class="rounded-md bg-tile-500 px-2 py-1 text-[11px] font-medium text-text-300 transition-colors hover:bg-tile-600"
								>
									Exit
								</button>
							</div>
						</div>
						{#if scenarioMissions.length}
							<div class="px-4 pb-3 {chatFullscreen ? 'mx-auto w-full max-w-3xl' : ''}">
								<div
									class="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-text-300"
								>
									<span>{missionsComplete ? '🎉 All goals done! Keep chatting or exit.' : '🎯 Your goals'}</span>
									<span>{missionsDone.length}/{scenarioMissions.length}</span>
								</div>
								<div
									class="h-1.5 overflow-hidden rounded-full bg-tile-500"
									role="progressbar"
									aria-label="Goals completed"
									aria-valuemin={0}
									aria-valuemax={scenarioMissions.length}
									aria-valuenow={missionsDone.length}
								>
									<div
										class="h-full rounded-full bg-emerald-500 transition-all duration-500"
										style="width: {(missionsDone.length / scenarioMissions.length) * 100}%"
									></div>
								</div>
								<ul class="mt-2 flex flex-wrap gap-1.5">
									{#each scenarioMissions as mission, mi (mi)}
										<li
											class="rounded-full px-2 py-0.5 text-[11px] font-medium {missionsDone.includes(mi)
												? 'bg-emerald-500/15 text-emerald-700'
												: 'bg-tile-500 text-text-300'}"
										>
											{missionsDone.includes(mi) ? '✓' : '○'}
											{mission}
											{#if missionsDone.includes(mi)}<span class="sr-only">(done)</span>{/if}
										</li>
									{/each}
								</ul>
							</div>
						{/if}
					{/if}
				</div>

				<div
					bind:this={transcriptContainer}
					class="p-4 {chatFullscreen ? 'min-h-0 flex-1 overflow-y-auto overscroll-contain' : ''}"
				>
					{#if scenarioPhase === 'learn'}
						<div class="mx-auto max-w-xl py-4">
							{#if isLoadingVocab}
								<div
									class="flex min-h-[300px] flex-col items-center justify-center gap-3 text-center"
								>
									<span class="animate-bounce text-4xl">📚</span>
									<p class="font-semibold text-text-300">Preparing your words & sentences…</p>
									<p class="text-sm text-text-200">
										Your tutor is choosing the words and practice sentences you'll need for this
										conversation.
									</p>
								</div>
							{:else if vocabError}
								<div class="rounded-xl border-2 border-rose-500/40 bg-rose-500/10 p-4 text-center">
									<p class="mb-3 text-sm font-medium text-text-300">{vocabError}</p>
									<div class="flex justify-center gap-2">
										<button
											type="button"
											onclick={fetchScenarioVocab}
											class="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
											>Retry</button
										>
										<button
											type="button"
											onclick={beginPracticePhase}
											class="rounded-lg bg-tile-500 px-3 py-1.5 text-xs font-medium text-text-300 transition-colors hover:bg-tile-600"
											>Skip to conversation</button
										>
									</div>
								</div>
							{:else if currentVocabItem}
								<div class="mb-2 flex items-center justify-between">
									<div class="flex items-center gap-2">
										<span
											class="rounded-full px-2 py-0.5 text-xs font-bold {currentVocabItem.kind ===
											'sentence'
												? 'bg-sky-500/15 text-sky-700'
												: 'bg-emerald-500/15 text-emerald-700'}"
										>
											{currentVocabItem.kind === 'sentence'
												? '💬 Practice sentence'
												: '🔤 New word'}
										</span>
										<span class="text-xs font-semibold text-text-200"
											>{currentVocabIndex + 1} of {scenarioVocab.length}</span
										>
									</div>
									{#if !trialActive}
										<button
											type="button"
											onclick={beginPracticePhase}
											class="text-xs text-text-200 underline underline-offset-2 hover:text-text-300"
											>Skip intro →</button
										>
									{/if}
								</div>
								<div class="mb-6 h-1.5 w-full overflow-hidden rounded-full bg-tile-500">
									<div
										class="h-full bg-emerald-500 transition-all duration-300"
										style="width: {(currentVocabIndex / scenarioVocab.length) * 100}%"
									></div>
								</div>

								<div class="rounded-2xl border-2 border-tile-500 bg-tile-300 p-6 text-center">
									<p class="mb-4 text-sm leading-relaxed text-text-200">
										{currentVocabItem.teachingLine}
									</p>
									<p
										class="mb-2 font-bold text-text-300 {currentVocabItem.kind === 'sentence'
											? 'text-2xl leading-relaxed'
											: 'text-4xl'}"
										dir="rtl"
									>
										{arabicFor(currentVocabItem.arabicTashkeel || currentVocabItem.arabic)}
									</p>
									<p class="mb-1 text-lg text-text-200">{currentVocabItem.transliteration}</p>
									<p class="mb-5 text-sm text-text-200">{currentVocabItem.english}</p>
									<div class="flex justify-center">
										<AudioButton variety={selectedVariety} text={currentVocabItem.arabicTashkeel || currentVocabItem.arabic} dialect={selectedDialect}
											>Hear it</AudioButton
										>
									</div>
								</div>

								<div class="mt-6 flex flex-col items-center gap-4">
									{#if vocabResult}
										<div class="flex flex-col items-center gap-2">
											<Similarity score={vocabResult.similarity} />
											<p
												class="text-sm font-semibold {vocabResult.passed
													? 'text-emerald-600'
													: 'text-orange-500'}"
											>
												{vocabResult.passed
													? 'Nice — that sounded great!'
													: 'Not quite — listen again and repeat.'}
											</p>
										</div>
										<div class="flex items-center gap-2">
											{#if vocabResult.passed}
												<button
													type="button"
													onclick={advanceVocab}
													class="rounded-xl bg-emerald-600 px-5 py-2.5 font-semibold text-white transition-colors hover:bg-emerald-700"
													>{currentVocabIndex < scenarioVocab.length - 1
														? 'Next →'
														: 'Start conversation →'}</button
												>
											{:else}
												<button
													type="button"
													onclick={toggleLearnRecording}
													disabled={isProcessing}
													class="rounded-xl bg-emerald-600 px-5 py-2.5 font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
													>Try again</button
												>
												{#if canSkipVocab}
													<button
														type="button"
														onclick={skipVocabWord}
														class="rounded-xl bg-tile-500 px-4 py-2.5 font-medium text-text-300 transition-colors hover:bg-tile-600"
														>Skip</button
													>
												{/if}
											{/if}
										</div>
									{:else}
										<button
											type="button"
											onclick={toggleLearnRecording}
											disabled={isProcessing}
											class="flex items-center justify-center gap-3 rounded-xl border-2 px-6 py-3 font-semibold text-text-300 transition-all duration-300 disabled:cursor-not-allowed disabled:opacity-50 {recording
												? 'border-red-500 bg-red-500/15 shadow-lg'
												: 'border-tile-600 bg-tile-300 hover:bg-tile-500'}"
											aria-label={recording ? 'Stop recording' : 'Record your pronunciation'}
										>
											{#if recording}
												<span class="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500"></span>
												<span class="text-sm tabular-nums"
													>{formatRecordingTime(recordingSeconds)}</span
												>
												<span class="text-sm font-medium">Listening — tap when done</span>
											{:else if isProcessing}
												<AudioLoading />
												<span class="text-sm font-medium">Checking…</span>
											{:else}
												<RecordButton />
												<span>Now you try</span>
											{/if}
										</button>
										{#if trialActive}
											<p class="text-center text-xs text-text-200">
												✨ {freeStepsLeft} free practice {freeStepsLeft === 1 ? 'step' : 'steps'} left
											</p>
										{:else if !hasActiveSubscription}
											<p class="text-center text-xs text-text-200">
												🔒 <button
													type="button"
													class="underline underline-offset-2 hover:text-text-300"
													onclick={openPaywallModal}>Subscribe</button
												> to practice speaking
											</p>
										{/if}
									{/if}
								</div>
							{/if}
						</div>
					{:else if conversation.length === 0 && !activeScenarioContext && !isTranscribing && !isGettingResponse && !chatError}
						<div
							class="flex h-full min-h-[400px] flex-col items-center justify-start py-6 text-center"
						>
							<div class="wave-emoji" aria-hidden="true">👋</div>
							<h3 class="mb-2 text-xl font-bold text-text-300">Start a Conversation</h3>
							<p class="max-w-md leading-relaxed text-text-200">
								Pick a beginner scenario below and your tutor will lead you through it out loud, or tap
								the mic below to start a free conversation with your AI tutor.
							</p>

							{#if !hasActiveSubscription && !freeScenario && introScenario && voiceScript(introScenario)}
								<button
									type="button"
									onclick={() => startScenario(introScenario)}
									class="mt-6 min-h-12 rounded-2xl bg-emerald-700 px-6 py-3 text-lg font-bold text-white shadow-md transition-colors hover:bg-emerald-800"
								>
									Introduce yourself in Arabic
								</button>
								<p class="mt-2 text-sm text-text-200">
									Your first one is free. You listen and answer out loud, so you'll need your microphone.
								</p>
							{/if}

							{#if !data.classSession}
								<div class="mt-6 w-full max-w-4xl text-left">
									<h4 class="mb-3 flex items-center gap-2 px-1 text-sm font-bold text-text-300">
										<span>💬</span> Just chat about…
									</h4>
									<div class="flex flex-wrap gap-2 px-1">
										{#each topicStarters as topic (topic.label)}
											<button
												type="button"
												onclick={() => startTopic(topic)}
												disabled={isProcessing}
												class="rounded-full border border-tile-600 bg-tile-400 px-3 py-1.5 text-sm font-medium text-text-300 transition-colors hover:bg-tile-500 disabled:opacity-60"
											>
												{topic.fromCourse ? '📘 ' : ''}{topic.label}
											</button>
										{/each}
									</div>
								</div>
							{/if}

							{#if scenariosForDialect.length > 0 && !activeScenarioContext}
								<div class="mt-8 w-full max-w-4xl">
									<div class="mb-3 flex items-center justify-between px-1">
										<h4 class="flex items-center gap-2 text-sm font-bold text-text-300">
											<span>🎯</span> Beginner Scenarios
										</h4>
										<span class="text-xs text-text-200">Tap a card to start talking</span>
									</div>
									<div class="grid grid-cols-1 gap-3 text-left sm:grid-cols-2 lg:grid-cols-3">
										{#each scenariosForDialect as scenario, si (scenario.id)}
											<button
												type="button"
												onclick={() => startScenario(scenario)}
												class="scen"
												style="--accent:{scenarioAccents[si % scenarioAccents.length]
													.accent}; --deep:{scenarioAccents[si % scenarioAccents.length].deep};"
											>
												<span class="scen-emoji" aria-hidden="true">{scenario.emoji}</span>
												<div class="min-w-0">
													<p class="mb-1 text-sm font-semibold text-text-300">{scenario.title}</p>
													<p class="text-xs leading-snug text-text-200">{scenario.description}</p>
												</div>
											</button>
										{/each}

										<!-- Custom scenario CTA -->
										<button
											type="button"
											onclick={() => (showCustomScenarioModal = true)}
											class="scen scen--custom"
											style="--accent:#0ea5e9; --deep:#0369a1;"
										>
											<span class="scen-emoji" aria-hidden="true">✨</span>
											<div class="min-w-0">
												<p class="mb-1 text-sm font-semibold text-text-300">Create your own</p>
												<p class="text-xs leading-snug text-text-200">
													Describe what you want to talk about and practice it.
												</p>
											</div>
										</button>
									</div>
								</div>
							{/if}
						</div>
					{:else}
						<div class="mx-auto max-w-3xl space-y-4">
							{#each conversation as message (message.id)}
								<MessageBubble
									{message}
									dialect={selectedDialect}
									showEnglish={displayEnglish}
									showTransliteration={displayTransliteration}
									showHint={displayHint}
									{playingMessageId}
									onWordClick={handleWordClick}
									onToggleFeedback={(id) => toggleMessageVisibility(id, 'showFeedback')}
								/>
							{/each}

							<!-- Reply suggestions: appear below the latest tutor message -->
							{#if hintsVisible && (currentHints.length > 0 || isLoadingHint)}
								<div class="ml-1 max-w-[90%] sm:max-w-[80%]">
									<p class="mb-1.5 text-xs font-bold text-sky-700">💡 You could say</p>
									{#if isLoadingHint}
										<p class="text-xs italic text-text-200">Thinking of replies…</p>
									{:else}
										<div class="flex flex-col gap-2">
											{#each currentHints as hint, hi (hi)}
												<div
													class="flex items-start gap-2 rounded-xl border border-dashed border-sky-500/40 bg-sky-500/10 p-2.5 sm:p-3"
												>
													<button
														type="button"
														onclick={() => sendHint(hint)}
														disabled={isProcessing || isGettingResponse}
														title="Send this reply"
														class="min-w-0 flex-1 text-left disabled:opacity-60"
													>
														<p
															class="text-base font-semibold leading-snug text-text-300 sm:text-lg"
															dir="rtl"
														>
															{arabicFor(hint.arabicTashkeel || hint.arabic)}
														</p>
														<p class="mt-0.5 text-xs italic text-text-200 sm:text-sm">
															{hint.transliteration}
														</p>
														<p class="mt-0.5 text-xs text-text-300 sm:text-sm">{hint.english}</p>
													</button>
													<div class="flex shrink-0 items-center gap-1.5">
														<AudioButton
															variety={selectedVariety}
															text={hint.arabicTashkeel || hint.arabic}
															dialect={selectedDialect}
															className="!p-1.5 !rounded-md bg-tile-500 hover:bg-tile-600"
														/>
														<button
															type="button"
															onclick={() => useHintInComposer(hint)}
															title="Edit before sending"
															aria-label="Edit before sending"
															class="rounded-md bg-tile-500 px-2 py-1 text-[11px] font-medium text-text-300 transition-colors hover:bg-tile-600"
														>
															✏️
														</button>
													</div>
												</div>
											{/each}
										</div>
									{/if}
								</div>
							{/if}

							<!-- Loading States -->
							{#if isTranscribing}
								<div class="animate-pulse rounded-xl border-2 border-sky-500/30 bg-sky-500/10 p-6">
									<div class="flex items-center gap-3">
										<div class="flex gap-1">
											<div class="h-3 w-3 animate-bounce rounded-full bg-sky-500"></div>
											<div
												class="h-3 w-3 animate-bounce rounded-full bg-sky-500"
												style="animation-delay: 0.2s"
											></div>
											<div
												class="h-3 w-3 animate-bounce rounded-full bg-sky-500"
												style="animation-delay: 0.4s"
											></div>
										</div>
										<div>
											<p class="text-lg font-semibold text-text-300">
												Processing your {recordingLanguage === 'ar' ? 'Arabic' : 'English'}...
											</p>
											<p class="text-sm text-text-200">Transcribing and translating</p>
										</div>
									</div>
								</div>
							{/if}

							{#if isGettingResponse}
								<div class="animate-pulse rounded-xl border-2 border-tile-500 bg-tile-300 p-6">
									<div class="flex items-center gap-3">
										<div class="flex gap-1">
											<div class="h-3 w-3 animate-bounce rounded-full bg-emerald-500"></div>
											<div
												class="h-3 w-3 animate-bounce rounded-full bg-emerald-500"
												style="animation-delay: 0.2s"
											></div>
											<div
												class="h-3 w-3 animate-bounce rounded-full bg-emerald-500"
												style="animation-delay: 0.4s"
											></div>
										</div>
										<div>
											<p class="text-lg font-semibold text-text-300">Tutor is thinking...</p>
											<p class="text-sm text-text-200">Preparing your personalized response</p>
										</div>
									</div>
								</div>
							{/if}

							<!-- Error state: something in the voice/chat pipeline failed -->
							{#if chatError}
								<div class="rounded-xl border-2 border-rose-500/40 bg-rose-500/10 p-4" role="alert">
									<div class="flex flex-wrap items-start justify-between gap-3">
										<div class="flex min-w-0 items-center gap-2">
											<span class="shrink-0 text-xl">⚠️</span>
											<p class="text-sm font-medium text-text-300">{chatError.message}</p>
										</div>
										<div class="flex shrink-0 gap-2">
											{#if chatError.retry}
												<button
													type="button"
													onclick={chatError.retry}
													class="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-rose-700"
												>
													Retry
												</button>
											{/if}
											<button
												type="button"
												onclick={() => (chatError = null)}
												class="rounded-lg bg-tile-500 px-3 py-1.5 text-xs font-medium text-text-300 transition-colors hover:bg-tile-600"
											>
												Dismiss
											</button>
										</div>
									</div>
								</div>
							{/if}
						</div>
					{/if}
					<!-- Scroll anchor: scroll-margin keeps content clear of the sticky composer -->
					<div bind:this={transcriptEnd} class="scroll-mb-48" aria-hidden="true"></div>
				</div>

				<!-- Composer: mic + language toggle, or typed input. Pinned to the bottom of the
             fullscreen chat, or sticky at the viewport bottom in the inline card.
             Hidden during the Learn phase, which has its own record control. -->
				{#if scenarioPhase !== 'learn'}
					<div
						class="border-t-2 border-tile-600 bg-tile-400 p-3 sm:p-4 {chatFullscreen
							? 'shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]'
							: 'sticky bottom-0 z-30 rounded-b-lg'}"
					>
						<div class="mx-auto max-w-3xl">
							{#if inputMode === 'text'}
								<div bind:this={keyboardContainer}>
									<div class="mb-2 flex flex-wrap items-center justify-between gap-2">
										<div class="flex flex-wrap items-center gap-2">
											<button
												type="button"
												onclick={toggleKeyboard}
												class="flex items-center gap-2 rounded-lg border border-tile-600 bg-tile-300 px-3 py-1.5 text-sm text-text-300 transition-colors hover:bg-tile-500"
											>
												{keyboard === 'virtual'
													? '📱 Use native keyboard'
													: '⌨️ Use virtual keyboard'}
											</button>
											<div
												class="flex overflow-hidden rounded-lg border border-tile-600 text-xs font-semibold"
											>
												<button
													type="button"
													onclick={() => (inputLanguage = 'ar')}
													class="px-3 py-1.5 transition-colors {inputLanguage === 'ar'
														? 'bg-tile-600 text-text-300'
														: 'bg-tile-300 text-text-200 hover:bg-tile-400'}">عربي</button
												>
												<button
													type="button"
													onclick={() => (inputLanguage = 'en')}
													class="px-3 py-1.5 transition-colors {inputLanguage === 'en'
														? 'bg-tile-600 text-text-300'
														: 'bg-tile-300 text-text-200 hover:bg-tile-400'}">EN</button
												>
											</div>
										</div>
										<button
											type="button"
											onclick={() => setInputMode('voice')}
											class="flex items-center gap-1 text-sm text-text-200 transition-colors hover:text-text-300"
											>🎙️ Voice</button
										>
									</div>

									<div class="block {keyboard !== 'virtual' ? 'hidden' : ''}">
										<arabic-keyboard showEnglishValue="true" showShiftedValue="true"
										></arabic-keyboard>
									</div>

									<textarea
										oninput={onRegularKeyboard}
										bind:value={typedValue}
										placeholder={inputLanguage === 'ar' ? 'اكتب رسالتك...' : 'Type your message...'}
										dir={inputLanguage === 'ar' ? 'rtl' : 'ltr'}
										rows="2"
										onkeydown={(e) => {
											if (e.key === 'Enter' && !e.shiftKey) {
												e.preventDefault();
												sendTypedMessage();
											}
										}}
										class="focus:ring-tile-600/50 block w-full rounded-xl border-2 border-tile-500 bg-tile-200 p-3 text-lg text-text-300 transition-all placeholder:text-text-100 focus:border-tile-700 focus:outline-none focus:ring-2 {keyboard ===
										'virtual'
											? 'hidden'
											: ''}"
									></textarea>

									<div class="mt-2 flex justify-end">
										<button
											type="button"
											onclick={sendTypedMessage}
											disabled={isProcessing}
											class="rounded-xl bg-emerald-600 px-5 py-2.5 font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
											>Send →</button
										>
									</div>
								</div>
							{:else}
								<!-- Voice mode: language toggle + one mic button -->
								<div class="flex items-center gap-2 sm:gap-3">
									<div class="seg-wrap shrink-0" role="group" aria-label="Speaking language">
										<button
											type="button"
											onclick={() => (inputLanguage = 'ar')}
											disabled={recording}
											class="seg {inputLanguage === 'ar' ? 'is-on' : ''}">عربي</button
										>
										<button
											type="button"
											onclick={() => (inputLanguage = 'en')}
											disabled={recording}
											class="seg {inputLanguage === 'en' ? 'is-on' : ''}">EN</button
										>
									</div>

									<button
										type="button"
										onclick={toggleRecording}
										disabled={isProcessing}
										class="mic-btn {recording ? 'is-rec' : ''}"
										aria-label={recording
											? 'Stop recording and send'
											: inputLanguage === 'ar'
												? 'Record Arabic'
												: 'Record English'}
									>
										{#if recording}
											<span class="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500"></span>
											<span class="text-sm tabular-nums"
												>{formatRecordingTime(recordingSeconds)}</span
											>
											<span class="text-sm font-medium"
												>Recording {recordingLanguage === 'ar' ? 'Arabic' : 'English'} — tap to send</span
											>
										{:else if isProcessing}
											<span class="text-sm font-medium">Processing…</span>
										{:else}
											<RecordButton />
											<span>{inputLanguage === 'ar' ? 'Speak Arabic' : 'Ask in English'}</span>
										{/if}
									</button>

									{#if recording}
										<button
											type="button"
											onclick={cancelRecording}
											aria-label="Cancel recording"
											title="Discard this recording"
											class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-tile-600 bg-tile-300 text-lg text-text-300 transition-colors hover:bg-tile-500"
											>✕</button
										>
									{:else}
										<button
											type="button"
											onclick={() => setInputMode('text')}
											aria-label="Type a message instead"
											title="Type a message instead"
											class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-tile-600 bg-tile-300 text-lg transition-colors hover:bg-tile-500"
											>⌨️</button
										>
									{/if}
								</div>

								{#if !hasActiveSubscription}
									<p class="mt-2 text-center text-xs text-text-200">
										🔒 <button
											type="button"
											class="underline underline-offset-2 hover:text-text-300"
											onclick={openPaywallModal}>Subscribe</button
										> to talk with the tutor
									</p>
								{/if}
							{/if}
						</div>
					</div>
				{/if}
			</div>
		{/if}
	</div>
</section>

{#if !hasActiveSubscription}
	<TutorAbout />
{/if}

<style>
	/* Dialect switcher */
	.dial-group[hidden] {
		display: none;
	}
	.dial-group {
		display: inline-flex;
		gap: 0.25rem;
		padding: 0.25rem;
		border-radius: 100px;
		background: var(--tile3);
		border: 2px solid var(--tile5);
	}

	.dial {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		padding: 0.4rem 0.8rem;
		border-radius: 100px;
		font-size: 0.78rem;
		font-weight: 600;
		color: var(--text2);
		cursor: pointer;
		transition:
			background 0.2s ease,
			color 0.2s ease;
	}

	.dial:hover {
		color: var(--text1);
	}

	.dial.is-on {
		background: var(--accent);
		color: #fff;
	}

	.dial-flag {
		font-size: 0.95rem;
		line-height: 1;
		transition: transform 0.22s ease-out;
	}

	.dial.is-on .dial-flag {
		transform: rotate(-3deg) scale(1.05);
	}

	/* Empty state */
	.wave-emoji {
		font-size: 3.75rem;
		line-height: 1;
		margin-bottom: 1rem;
		transform-origin: 70% 70%;
		animation: wave 2.2s ease-in-out infinite;
	}

	@keyframes wave {
		0%,
		60%,
		100% {
			transform: rotate(0deg);
		}
		10%,
		30% {
			transform: rotate(14deg);
		}
		20%,
		40% {
			transform: rotate(-8deg);
		}
	}

	/* Scenario cards */
	.scen {
		display: flex;
		align-items: flex-start;
		gap: 0.75rem;
		padding: 1rem;
		text-align: left;
		border-radius: 1.1rem;
		border: 2px solid var(--tile5);
		background: var(--tile3);
		box-shadow: 0 4px 0 var(--tile5);
		cursor: pointer;
		transition:
			transform 0.18s cubic-bezier(0.34, 1.56, 0.64, 1),
			box-shadow 0.18s ease,
			border-color 0.18s ease;
	}

	.scen:hover {
		transform: translateY(-4px);
		border-color: var(--accent);
		box-shadow: 0 8px 0 var(--deep);
	}

	.scen:active {
		transform: translateY(2px);
		box-shadow: 0 1px 0 var(--deep);
	}

	.scen--custom {
		border-style: dashed;
		background: color-mix(in srgb, var(--accent) 7%, var(--tile3));
	}

	.scen-emoji {
		font-size: 1.8rem;
		line-height: 1;
		flex-shrink: 0;
		transition: transform 0.22s ease-out;
	}

	.scen:hover .scen-emoji {
		transform: rotate(-3deg) scale(1.05);
	}

	/* Composer */
	.seg-wrap {
		display: inline-flex;
		gap: 0.25rem;
		padding: 0.25rem;
		border-radius: 100px;
		background: var(--tile3);
		border: 2px solid var(--tile5);
	}

	.seg {
		padding: 0.45rem 0.9rem;
		border-radius: 100px;
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--text2);
		cursor: pointer;
		transition:
			background 0.2s ease,
			color 0.2s ease;
	}
	.seg:disabled {
		opacity: 0.5;
	}
	.seg.is-on {
		background: var(--tile5);
		color: var(--text1);
	}

	.mic-btn {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.7rem;
		padding: 0.7rem 1rem;
		border-radius: 1rem;
		border: 2px solid #15803d;
		background: #22c55e;
		color: #fff;
		font-weight: 600;
		box-shadow: 0 4px 0 #15803d;
		cursor: pointer;
		transition:
			transform 0.14s ease,
			box-shadow 0.14s ease,
			filter 0.2s ease;
	}
	.mic-btn:hover:not(:disabled) {
		filter: brightness(1.06);
	}
	.mic-btn:active:not(:disabled) {
		transform: translateY(4px);
		box-shadow: 0 0 0 #15803d;
	}
	.mic-btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
	.mic-btn.is-rec {
		background: #ef4444;
		border-color: #b91c1c;
		box-shadow: 0 4px 0 #b91c1c;
	}
	.mic-btn.is-rec:active {
		box-shadow: 0 0 0 #b91c1c;
	}

	@media (prefers-reduced-motion: reduce) {
		.wave-emoji {
			animation: none;
		}
		.dial,
		.dial-flag,
		.scen,
		.scen-emoji,
		.seg,
		.mic-btn {
			transition: none;
		}
		.scen:hover {
			transform: none;
		}
		.scen:hover .scen-emoji,
		.dial.is-on .dial-flag {
			transform: none;
		}
	}
</style>
