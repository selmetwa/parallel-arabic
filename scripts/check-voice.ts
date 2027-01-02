/**
 * Listens to a guided lesson or tutor scenario and lists the clips that sound
 * mispronounced, for a person to play. It can't tell ح from ه reliably.
 *
 *   npm run check:voice -- egyptian-arabic/scenario-ordering-coffee
 *   npm run check:voice -- egyptian-arabic/scenario-ordering-coffee --live   # also the partner's live replies (needs npm run dev)
 *   npm run check:voice -- egyptian-arabic/scenario-ordering-coffee --only-live   # just those
 *   npm run check:voice -- <dialect>/<id> --max=0.25                         # dollars; the default is 0.50
 *   npm run check:voice -- <dialect>/<id> <dialect>/<id> …                   # several; clips they share are heard once
 *
 * Costs about half a cent per clip (Gemini). Every request reserves its worst
 * case first, so a run can't pass --max.
 */
import { config } from 'dotenv';
import { mkdtempSync, readFileSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { roleplayOpener } from '../src/lib/guided/runner';
import { STRETCH_SLOW } from '../src/lib/guided/voices';
import { guidedScriptSchema, type Phrase, type Roleplay } from '../src/lib/guided/types';

config({ path: '.env.local' });
config();

const args = process.argv.slice(2);
const targets = args.filter((a) => /^[a-z-]+\/[\w-]+$/.test(a));
const MAX = Number(args.find((a) => a.startsWith('--max='))?.slice(6) ?? 0.5);
const SITE = args.find((a) => a.startsWith('--site='))?.slice(7) ?? 'http://localhost:5173';
const LISTENS = 3;
const OUTPUT_TOKENS = 1000;
// Dollars per token, doubled from the text price because the audio price isn't confirmed.
const PRICE_IN = 3 / 1e6;
const PRICE_OUT = 7.5 / 1e6;
const WORST_CASE = OUTPUT_TOKENS * PRICE_OUT + 1000 * PRICE_IN;
/** A live reply and its audio: a guess on the high side, as neither says what it cost. */
const LIVE_LINE = 0.01;

interface Item {
	dialect: string;
	name: string;
	arabic: string;
	expected: string;
	file: string;
	answers: string[];
}

let spent = 0;
let held = 0;
const failures = new Set<string>();
class CapReached extends Error {}
function hold(usd: number) {
	if (spent + held + usd > MAX) throw new CapReached();
	held += usd;
}
function settle(reserved: number, actual: number) {
	held -= reserved;
	spent += actual;
}

async function listen({ file, expected, dialect }: Item): Promise<string> {
	// Near the cap, wait for requests under way to settle: they cost far less than their worst case.
	while (held > 1e-9 && spent + held + WORST_CASE > MAX) await new Promise((r) => setTimeout(r, 200));
	hold(WORST_CASE);
	let cost = WORST_CASE;
	try {
		const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY! },
			body: JSON.stringify({
				contents: [{ parts: [
					{ inlineData: { mimeType: 'audio/mp3', data: readFileSync(file).toString('base64') } },
					{ text: `A teacher of spoken Arabic (${dialect}) is checking a synthetic voice. The line should sound like: "${expected}" (2 or ' = glottal stop, 3 = ayn, 7 = strong h; everyday speech, no formal case endings unless written). Listen closely. List only clear mistakes a native speaker would notice: a wrong vowel or consonant, an added or missing ending, a strange sound. Ignore how long a vowel is held. If there are none, answer OK. Otherwise answer in one line: word: what is said instead.` }
				] }],
				generationConfig: { temperature: 0.3, maxOutputTokens: OUTPUT_TOKENS, thinkingConfig: { thinkingLevel: 'low' } }
			}),
			signal: AbortSignal.timeout(60000)
		});
		if (!res.ok) {
			cost = 0;
			failures.add(`Gemini answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
			return '';
		}
		const data = await res.json();
		const used = data.usageMetadata ?? {};
		cost = (used.promptTokenCount ?? 0) * PRICE_IN + ((used.candidatesTokenCount ?? 0) + (used.thoughtsTokenCount ?? 0)) * PRICE_OUT;
		return (data.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('').trim();
	} catch (e) {
		failures.add(e instanceof Error ? e.message : String(e));
		return '';
	} finally {
		settle(WORST_CASE, cost);
	}
}

/** Plays the learner, saying each goal's phrase, and saves how the partner's replies sound in the app. */
async function liveLines(rp: Roleplay, dialect: string): Promise<Item[]> {
	const dir = mkdtempSync(join(tmpdir(), 'check-voice-'));
	const post = async (path: string, body: unknown) => {
		const res = await fetch(SITE + path, { method: 'POST', headers: { 'Content-Type': 'application/json', origin: SITE }, body: JSON.stringify(body) });
		if (!res.ok) throw new Error(`${path} answered ${res.status}. Is "npm run dev" running?`);
		return res;
	};
	const opener = roleplayOpener(rp, dialect);
	const history = [{ role: 'user', content: opener }];
	const items: Item[] = [];
	for (const said of [opener, ...rp.missions.map((m) => m.phrase.arabic)]) {
		hold(LIVE_LINE);
		settle(LIVE_LINE, LIVE_LINE);
		const first = said === opener;
		const reply = await (await post('/api/tutor-chat', { message: said, dialect, conversation: first ? [] : history, proficiencyLevel: 'A1', missions: rp.missions.map((m) => m.text), isSetup: first })).json();
		const arabic = reply.arabicTashkeel || reply.arabic;
		const audio = await post('/api/text-to-speech', { text: arabic, dialect, role: `partner-${rp.partnerGender}` });
		const file = join(dir, `live-${items.length + 1}.mp3`);
		writeFileSync(file, Buffer.from(await audio.arrayBuffer()));
		items.push({ dialect, name: 'live', arabic, expected: reply.transliteration, file, answers: [] });
		if (!first) history.push({ role: 'user', content: said });
		history.push({ role: 'assistant', content: reply.arabic });
	}
	return items;
}

async function main() {
	if (!targets.length || !(MAX > 0)) throw new Error('Say what to check: npm run check:voice -- egyptian-arabic/scenario-ordering-coffee');
	if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not set');
	const scripts = targets.map((t) => guidedScriptSchema.parse(JSON.parse(readFileSync(join('src/lib/data/guided', `${t}.json`), 'utf-8'))));

	// Each recorded phrase, with the transliteration learners see.
	const clips = new Map<string, Item>();
	const add = (dialect: string, name: string, clip: string, phrase: Phrase) =>
		clips.set(clip, { dialect, name, arabic: phrase.arabicTashkeel, expected: phrase.transliteration, file: join('static/audio/guided', `${clip}.mp3`), answers: [] });
	for (const { dialect, beat: { phrase, say, ask } } of scripts.flatMap((s) => s.steps.flatMap((step) => step.beats.map((beat) => ({ dialect: s.dialect, beat }))))) {
		if (phrase) for (const seg of say) if (seg.lang === 'ar' && seg.text === phrase.arabicTashkeel) add(dialect, 'recorded', seg.clip, phrase);
		if (ask?.kind === 'arabic') {
			add(dialect, 'recorded', ask.normal.clip, ask.phrase);
			// Elsewhere the slow clip is the same take, slowed down.
			if (!STRETCH_SLOW.has(dialect)) add(dialect, 'recorded, slow', ask.slow.clip, ask.phrase);
		}
	}
	const onlyLive = args.includes('--only-live');
	const items = onlyLive ? [] : [...clips.values()];
	if (onlyLive || args.includes('--live')) {
		for (const { dialect, steps } of scripts) {
			const rp = steps.find((s) => s.roleplay)?.roleplay;
			if (rp) items.unshift(...(await liveLines(rp, dialect)));
		}
	}

	// Everything gets its first listen before anything gets a second.
	const jobs = Array.from({ length: LISTENS }, () => items).flat();
	let capped = false;
	await Promise.all(Array.from({ length: 16 }, async () => {
		for (let item = jobs.shift(); item && !capped; item = jobs.shift()) {
			try {
				const answer = await listen(item);
				if (answer) item.answers.push(answer);
			} catch (e) {
				if (!(e instanceof CapReached)) throw e;
				capped = true;
			}
		}
	}));

	const wrong = (i: Item) => i.answers.filter((a) => !/^ok\b/i.test(a));
	const suspicious = items.filter((i) => wrong(i).length >= 2);
	const unchecked = items.filter((i) => i.answers.length < 2);
	for (const i of suspicious) console.log(`\n✗ ${i.arabic}  (${i.expected}) [${i.dialect}, ${i.name}]\n  ${wrong(i).join('\n  ')}\n  ${i.file}`);
	for (const f of failures) console.error(`! ${f}`);
	console.log(`\n${items.length} clips, ${suspicious.length} to listen to, ${unchecked.length} not checked${capped ? ' (stopped at the spending cap)' : ''}. About $${spent.toFixed(3)}.`);
}

main().catch((e) => {
	console.error(e instanceof Error ? e.message : e);
	process.exit(1);
});
