# Classroom: a tutor workspace built from class notes (+ beta waitlist page)

## Context
Learners with a private tutor keep a shared Google Doc during class. It ends up messy: half-translated words, tables with empty cells, grammar that only shows up in the examples (عمل vs خلّى, ايه اللي بيخلّيك…؟), and loose sentences from the conversation. Tutor Notes already turns such a doc into a private lesson for one learner (subscribers only, 4 users so far).

**Classroom** is a free product for tutors at `/classroom`.
- A tutor keeps a class list (each student tagged with their dialect) and uploads each class's doc as a **session**.
- Each session becomes a clean **lesson sheet** that the tutor and the student both see.
- It also becomes **exercises** the tutor assigns: lesson, sentence practice, games, speaking, story. Each one is graded, with the results reported to the tutor.
- It also gets a **session-only AI Tutor chat**.

Students pay nothing for Classroom content. The product is a growth channel: each tutor brings their students.

It launches as a **beta**, with a `/for-tutors` marketing page and a waitlist saved in the DB. CTAs on `/about` and `/features` link to it. Inspiration: after-lesson.com/for-tutors, a direct competitor covering the same dialects.

**Approved by the user:** prod DB migrations are OK; branch off `tutor-notes-split` (new branch `classroom`); tutors are free; students don't pay; no grammar or mastery model; a generation cap for tutors.

## Decisions
1. `user.account_type = 'learner' | 'tutor'`. **Tutors can't use the learner app**: anything outside `/classroom/*` and the auth and legal pages redirects to `/classroom`. One account has one type; tutors sign up with their own email.
2. **Beta gating:** `/classroom/signup` works only for an email on the waitlist with `approved_at` set. The admin approves from `/admin-panel` (an Approve button) and an invite email goes out. Everyone else sees "You're on the waitlist" with a form to join it.
3. **Free for students** covers Classroom content only: sessions from their tutor, assigned work, and the session chat. The rest of the app stays paywalled.
4. **Keep it simple:** no mastery model. The student page lists words and grammar points by session, with ✓/✗ counts from graded work.
5. **Either side can upload** a session. Session words go into the student's `saved_word` deck.
6. **Speaking** is graded on the transcript only; no audio is stored.
7. **Tutor cap:** 30 generations (session extractions plus exercises) per tutor per day.
8. Solo Tutor Notes (`/notes`) keeps working as it does today, and also gets the lesson sheet and the session chat.

## Data model (one migration via Supabase MCP `apply_migration`)
```sql
alter table "user" add column account_type text not null default 'learner'
  check (account_type in ('learner','tutor'));

create table tutor_waitlist (
  id text primary key, email text not null unique, name text,
  dialects text[], students_count text, platform text,   -- optional form fields
  source text,                                            -- 'for-tutors' | 'about' | 'features' | 'classroom-signup'
  created_at bigint not null, approved_at bigint
);

create table classroom_student (
  id text primary key,
  tutor_id text not null references "user"(id) on delete cascade,
  student_id text references "user"(id) on delete set null,     -- null until the invite is accepted
  name text not null, dialect text not null,
  invite_token text not null unique, invite_email text,
  status text not null default 'pending' check (status in ('pending','active','removed')),
  created_at bigint not null, joined_at bigint, removed_at bigint
);

alter table tutor_lesson
  alter column user_id drop not null,
  add column classroom_student_id text references classroom_student(id) on delete cascade,
  add column uploaded_by text references "user"(id),
  add column session_date bigint;

create table classroom_assignment (
  id text primary key,
  classroom_student_id text not null references classroom_student(id) on delete cascade,
  session_id text not null references tutor_lesson(id) on delete cascade,
  kind text not null check (kind in ('lesson','sentences','game','speaking','story','chat')),
  title text not null, payload jsonb not null,
  status text not null default 'assigned' check (status in ('assigned','in_progress','done')),
  result jsonb,          -- { score, total, items: [{ prompt, expected, given, correct, words[] }] }
  created_at bigint not null, started_at bigint, done_at bigint
);

create table classroom_notification (
  id text primary key, user_id text not null references "user"(id) on delete cascade,
  kind text not null, ref_id text not null, read_at bigint, created_at bigint not null
);

alter table tutor_conversation add column session_id text references tutor_lesson(id) on delete set null;
```
- RLS is enabled on the new tables with no policies. All access goes through server routes with the service client (`$lib/supabaseClient`), the same as `tutor_lesson`.
- Before running the migration, check against the live schema that `tutor_lesson.user_id` is actually NOT NULL, and the `tutor_conversation` columns.

## Implementation

### 0. Setup
- `git checkout -b classroom` (off `tutor-notes-split`).
- Replace `docs/plans/2026-12-09-classroom.md` with this plan, following the repo plan convention.

### 1. Marketing page and waitlist (ship first; it doesn't depend on the rest)
- **`src/routes/for-tutors/+page.svelte`:**
  - Structure: a hero with a **Beta** pill → "From messy class notes to practice, grading and reports" → a how-it-works strip (Add students → Upload the class doc → Assign → See results).
  - A feature grid:
    - lesson sheet
    - class list with dialect tags
    - five exercise types
    - auto-grading and reports
    - session-only AI Tutor
    - free for tutors and their students
  - A before/after visual of a messy doc becoming a clean sheet, using the class-doc example.
  - FAQ, and the waitlist form, which also appears at the top and bottom.
  - Visual language: the `/about` page (its `heading` snippet, `.section`, `.cta`, `.finale` styles, copied as local styles). No "AI" in copy except "AI Tutor" (memory rule).
- **`src/routes/for-tutors/+page.server.ts`:** a form action `join` that:
  - validates with `isValidEmail` (`src/lib/server/email.ts`);
  - rejects a filled hidden honeypot field silently;
  - does an upsert on `email` (`ignoreDuplicates`), so it never leaks whether an email is already on the list;
  - sends a confirmation email through `sendEmail`, non-blocking;
  - stores `source` from a hidden field / `?ref=`;
  - returns `{ joined: true }`, which the page shows as a "You're on the list" state.
- **SEO:** add a `'for-tutors'` entry to `pages` and to the `simple` map in `src/lib/utils/seo.ts`, and add `/for-tutors` to `src/routes/sitemap.xml/+server.ts`.
- **CTAs:**
  - `src/routes/about/+page.svelte`: a new band section before the closing finale. Kicker "For tutors", title "Teach Arabic? Turn your class notes into homework.", a "Beta" pill, and a button → `/for-tutors?ref=about`.
  - `src/routes/features/+page.svelte`: a card/band after the Games grid, with the same copy and a button → `/for-tutors?ref=features`.
- **Admin:** in `src/routes/admin-panel`, add a "Tutor waitlist" table (email, fields, date) with an **Approve** button. Approve sets `approved_at` and emails a link to `/classroom/signup?email=…`.

### 2. Account type, gating, tutor sign-up
- **`src/routes/+layout.server.ts`:** when `locals.user.account_type === 'tutor'`, skip the paywall and onboarding. If the path isn't allowlisted, redirect to `/classroom`.
  - Allowlist: `/classroom`, `/logout`, `/privacy`, `/terms`, `/support`, `/password-reset`, `/for-tutors`, `/api`.
  - Read `url.pathname` only inside the tutor branch, to keep the existing optimization.
- **`src/routes/+layout.svelte`:** when the path starts with `/classroom`, render only the children (no nav, footer, onboarding or modals).
- **`src/routes/classroom/+layout.svelte`:** a header with the logo, "Classroom · Beta", a notification bell and the account menu.
- **`src/lib/server/user-context.ts` / `/api/me`:** expose `accountType`.
- **`/classroom/signup`:** a copy of `src/routes/signup` (with Turnstile), plus a waitlist approval check.
  - The action sets a short-lived `signup_role=tutor` cookie. The Google button sets it before the OAuth redirect.
  - `syncSupabaseUserWithDB` (`src/lib/helpers/supabase-auth-helpers.ts`) and `src/routes/api/auth/sync` set `account_type='tutor'` **only when inserting** a new row, and only if the email is approved. They send a tutor welcome instead of `sendWelcomeEmail`.
- **`/classroom/login`:** the shared login with `next=/classroom`. A learner account on `/classroom/*` (other than `join`) sees "This is a learner account" and a log-out button.
- **First visit:** ask for the tutor's display name (`user.name`).
- **Money-costing learner APIs** refuse tutor accounts unless the call carries Classroom context the tutor has access to. This covers `create-story`, `generate-*`, `tutor-chat` and `text-to-speech`.

### 3. Class list, students, invites
- **`src/lib/server/classroom/`** holds:
  - `store.ts`: queries;
  - `access.ts`: `requireTutor(locals)` and `requireClassroomAccess(userId, classroomStudentId)`, which allows the tutor who owns the row or the active student, and returns 403 for anyone else;
  - `metrics.ts`: pure ✓/✗ aggregation;
  - `cap.ts`: the daily generation count, taken from `tutor_lesson` and `classroom_assignment` rows created today by the tutor.
- **`/classroom`:** the class list. Each row shows name, **dialect tag** (labels from `$lib/constants/dialects`), Invited/Joined, the number of sessions, the last session date, and open assignments. Plus **Add student** (name, dialect, optional email) → shows the invite link (copy / email via `sendEmail`).
- **`/classroom/join/[token]`** (the only Classroom page learners can open):
  - Logged out: an intro, then signup or login with `next` back to the link.
  - A learner sees a consent screen: what's shared (results on this tutor's work, session chat transcripts, session uploads) and what's not (the rest of their activity, their email). **Join** then:
    - sets `student_id` and `active`;
    - backfills `tutor_lesson.user_id` for the student's sessions;
    - inserts their kept words into `saved_word` (reusing the insert from the Tutor Notes build);
    - notifies the tutor.
  - A tutor account or a bad token gets a clear message.
- **Learner `/profile`:** a "Your tutors" card with **Leave class** (sets `removed`).

### 4. Sessions and the lesson sheet
- **Extraction schema** (`src/lib/schemas/tutor-notes-schema.ts`): `kind: 'vocab' | 'concept' | 'sentence'`. Sentences are loose Arabic sentences from the notes, cleaned and translated, with `group` set to the concept they show. Update the prompt in `src/lib/server/tutor-notes/extract.ts`. The coverage check (`coverage.ts`) already counts sentence tokens.
  - Make sure `prepare.ts` and the build skip `sentence` items as words but can feed them to the pool as class sentences (the plan already says to reuse the tutor's own examples verbatim).
- **Photos:** `src/lib/server/tutor-notes/read-source.ts` accepts jpg/png/webp and sends them as `inlineData`, the same way as PDFs.
- **Upload:**
  - Tutor: `/classroom/students/[id]/sessions/new` (date + paste/file) → `POST /api/classroom/sessions`, which reuses `readSource` + `extractNotes`, inserts a `tutor_lesson` with `classroom_student_id`, `uploaded_by` and `user_id = student_id` (or null), and checks the cap.
  - Student: "Add class notes" in My classes, which posts to the same route.
  - Then the existing review/tick screen. The UI comes from `src/routes/notes/[id]/+page.svelte`, split into a component shared by both sides.
- **The lesson sheet** is a view of the extraction (no AI call), in a new `src/lib/components/classroom/LessonSheet.svelte`:
  - vocab grouped by `group`, with linked forms (singular/plural, m/f) together;
  - each concept with its explanation and its class sentences;
  - the other sentences;
  - tashkeel, transliteration and English toggles, and print CSS.
- **Pages:**
  - Tutor: `/classroom/sessions/[id]` with Sheet / Assign / Results.
  - Student: `/notes/[id]` gets **Sheet / Practise / Chat** tabs. Its paywall check allows rows with a `classroom_student_id` the student is active in.
- **Student page `/classroom/students/[id]`:** sessions, plus a **Words** tab with all vocab across sessions and ✓/✗ counts. "Missed often" (✗ ≥ 2 and ✗ > ✓) is sorted to the top. Plus a **Grammar** tab (concepts with their sentences) and an **Assignments** tab.

### 5. Exercises, grading, reports
**Assign** on the session page: choose the kind, the words (all / the session's / missed often), and an optional note → `POST /api/classroom/assignments` (checks the cap) → the student is notified.

| Kind | Generation | Player | Grading |
|---|---|---|---|
| lesson | The existing Tutor Notes build (`src/lib/server/tutor-notes/build.ts`, split parts included) | `LessonPlayerV2` | Per graded step |
| sentences | 10 sentences from the session words/concepts (one flat-schema Gemini call, `config` + `thinkingBudget: 0`, `generateContentWithRetry`), plus the class sentences | `LessonWriteStep` / `LessonReorderStep` | Per sentence |
| game | No AI call: the session words → `GameWord[]` (`$lib/games/word-pool`) for MemoryPairs, WordScramble or SpeedRound | The existing game component inside an assignment shell | The game's score |
| speaking | The class sentences, plus up to 5 generated | `SpeakSentence` → `/api/speech-to-text` | `normalizeArabicText` token match ≥ 80% = pass |
| story | `create-story` with `reviewWords` = the session words (it already makes a 3–5 question quiz) | `StoryReader` + quiz | Quiz score |
| chat | No AI call: a goal (N messages) | The session chat (§6) | Done when the goal is met; reports which session words were used |

- **Wiring results:**
  - Add an optional `onResult({ correct, given })` prop to `LessonMcqStep`, `LessonWriteStep` and `LessonReorderStep` (`src/lib/components/lesson-v2/`) and to the game components. `LessonPlayerV2` passes it through.
  - A new `/assignments/[id]` page (the student shell) collects the results into `result.items` with `words[]`, then `POST /api/classroom/assignments/[id]/result`.
  - Paywall checks on the build, games, story and speech-to-text routes allow requests that carry an assignment id the student owns.
- **Reports:**
  - The tutor's assignment view: score, each item (prompt / expected / given / ✓✗), and time taken. Speaking shows the transcript; chat shows the transcript and the session words used.
  - Notifications through the bell (`classroom_notification`).
  - A daily digest email to tutors, via a new cron in `src/routes/api/cron`, the same setup as the retention emails.
- **Student side:**
  - A "From your tutor" card on home, listing open assignments.
  - A **My classes** section at the top of `/notes`: sessions labelled with the tutor's name, plus their assignments.

### 6. Session-only AI Tutor chat
- Opens at `/tutor?session=<id>`, which reuses the existing chat page (`src/routes/tutor/+page.svelte`), its voice, hints and text-to-speech, with a "Practising: <title>" header. The page passes `sessionId` to `/api/tutor-chat`, `/api/tutor-hint` and `/api/tutor-save-session`.
- **`src/routes/api/tutor-chat/+server.ts`:** with `sessionId`:
  - it checks access (an active student, or the solo owner who is a subscriber);
  - it replaces the `formatLearnerContextForPrompt` block with the session material (vocab, concepts + explanations, class sentences);
  - it adds these rules: use only the session's vocab and grammar plus common function words; steer the conversation so the student has to use the session's grammar; reply with session words when the student goes off-list; correct mistakes on session items.
- After each reply, an off-vocab ratio is computed against the session vocab plus `$lib/constants/common-words`. Above 20%, it's logged, with one retry using a stricter prompt.
- The conversation is saved with `tutor_conversation.session_id`. The tutor sees the transcript, its length, and which session words the student used (worked out by code from normalized student messages).

## Critical files
- **New:**
  - `src/routes/for-tutors/*`
  - `src/routes/classroom/**`
  - `src/routes/api/classroom/**`
  - `src/routes/assignments/[id]/*`
  - `src/lib/server/classroom/*`
  - `src/lib/components/classroom/*`
- **Modified:**
  - `src/routes/+layout.server.ts`, `src/routes/+layout.svelte`
  - `src/lib/helpers/supabase-auth-helpers.ts`, `src/routes/api/auth/sync`
  - `src/lib/schemas/tutor-notes-schema.ts`, `src/lib/server/tutor-notes/{extract,read-source,prepare,build}.ts`
  - `src/routes/notes/**`
  - `src/lib/components/lesson-v2/*`, `LessonPlayerV2.svelte`
  - `src/routes/api/tutor-chat/+server.ts`, `src/routes/tutor/+page.svelte`
  - `src/routes/about/+page.svelte`, `src/routes/features/+page.svelte`
  - `src/lib/utils/seo.ts`, `src/routes/sitemap.xml/+server.ts`
  - `src/routes/admin-panel/*`, `src/routes/profile`
- **Svelte work:** use the Svelte MCP autofixer on every changed `.svelte` file. Pass `className=""` on new `SaveButton` call sites (memory rule).

## Order of work (run straight through, no check-ins)
1. Migration
2. §1 marketing page and waitlist
3. §2 gating and sign-up
4. §3 class list and invites
5. §4 sessions and lesson sheet
6. §5 exercises and reports
7. §6 session chat

After each step: `npm run check` and `npm run test`, then a commit.

## Verification
- **Unit tests (vitest):**
  - the waitlist action (valid, invalid, duplicate, honeypot);
  - `requireClassroomAccess`;
  - the gating redirect allowlist;
  - `sentence` extraction on the class-doc fixture (add the user's example to `src/lib/server/tutor-notes/fixtures`);
  - sheet grouping;
  - ✓/✗ aggregation and "missed often";
  - speaking transcript match;
  - the chat off-vocab ratio;
  - the daily cap.
- **Route tests:**
  - a tutor can't read another tutor's student;
  - a removed student's tutor gets 403;
  - a learner can't reach `/classroom/*` except join;
  - a tutor is redirected away from `/`;
  - assigned work bypasses the paywall, and non-assigned work doesn't;
  - an unapproved email can't sign up as a tutor.
- **DB:** after the migration, check via `execute_sql` that the new tables exist, and that `get_advisors` shows no new security warnings (RLS enabled).
- **Manual (user, no browser MCP):**
  - the waitlist on `/for-tutors` and the CTAs on `/about` and `/features`;
  - approve the email in the admin panel → tutor sign-up → add a student → join with a learner account;
  - upload the example doc → sheet → assign each exercise type → complete it as the student → check the report and the bell;
  - the session chat stays on topic.

## Implementation notes (where the build differs from the plan above)
- **No new `sentence` extraction kind.** The vocab pass already keeps each full sentence from the notes as an item with `partOfSpeech: "sentence"`. The sheet (`src/lib/classroom/sheet.ts`) uses those. The grammar pass now quotes every notes line that shows its pattern (joined by ` || `), and the sheet links sentences to grammar points through those quotes.
- **Tutor sign-up uses the shared `/signup` and `/login`.** No cookie is needed: an email approved on the waitlist becomes a tutor account when its row is created (`syncSupabaseUserWithDB`). `/classroom/signup` only checks the approval.
- **Student class pages live at `/notes/class/[id]`.** `/notes/[id]` redirects there, which leaves the solo Tutor Notes page untouched. Solo lessons no longer list class sessions.
- **Games: Memory Pairs only.** It got an optional `onFinish` with wrong flips per word. The other games don't report results.
- **Story and sentence practice use one Classroom generator** (`src/lib/server/classroom/generate.ts`) instead of `create-story`, which saves stories into the learner's library and records audio.
- **Speaking pass mark is 70%** of the speaking screen's own similarity score (`SPEAKING_PASS`).
- **Free extras for class members.** Text-to-speech treats a student in an active class (or a tutor) as a subscriber. Speech-to-text was already open to signed-in users.
- **A lesson assignment builds on the session row itself.** It holds the first 80 kept words, and later lesson assignments reuse it.
- **Session chat:** `/tutor?session=<id>` (plus `&assignment=<id>` from a chat assignment). `/api/tutor-hint` is unchanged and still gives general hints.
- **Daily tutor digest:** `/api/cron/classroom-digest` at 16:00 UTC, registered with the health checks.
