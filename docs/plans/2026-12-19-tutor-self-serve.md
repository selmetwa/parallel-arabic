# Plan: tutors can apply to the /tutors directory themselves

## Context

`/tutors` (PR #312, merged) lists one tutor, Maryam. Her public profile is a static array in
`src/lib/constants/tutors.ts`. Her private email and WhatsApp number are a row in the `tutor_contact`
table (RLS on, no policies, so only the server can read it). Adding a tutor means a code change and
a deploy.

Goal: tutors fill in a form at `/tutors/apply`, confirm their email, and appear once you approve them.
They can edit their profile later through a private link.

Decisions so far:
- **No account required** (for now). Email confirmation replaces the login.
- **Optional photo.**
- **Optional per-lesson price** with a currency.
- **Manual approval** of every new profile and every edit. I suggested this and you didn't object; you
  can change it later.

Work on a new branch `tutor-applications` from `origin/master` in the tutors worktree. Step 0: copy
this plan to `docs/plans/2026-12-19-tutor-self-serve.md`.

## 1. Database (production; additive, nothing dropped)

One migration (`mcp__supabase__apply_migration`):

- **`tutor_profile`**
  - Identity: `id uuid pk`, `slug text unique not null`.
  - `status text`, one of `unconfirmed` · `pending` · `approved` · `rejected` · `hidden`.
  - Public fields:
    - `name`, `first_name`, `country`
    - `dialects text[]`, `headline`, `about text[]` (paragraphs), `credentials text[]`
    - `photo_path text null`
    - `price_amount numeric(8,2) null` and `price_currency text null`, currency one of
      `USD`, `EUR`, `GBP`, `EGP`
  - Structured-data fields, set by the admin on approval: `job_title`, `alumni_of`, `works_for`.
  - `pending_changes jsonb null`: an edit waiting for review. The approved version stays live until it's
    approved.
  - Tokens: `confirm_token_hash`, `confirm_expires_at`, `edit_token_hash`.
  - Timestamps: `consent_at`, `email_confirmed_at`, `approved_at`, `reviewed_note`, `created_at`,
    `updated_at`.
  - Access: RLS on with no policies, and `revoke all … from anon, authenticated`, the same as
    `tutor_contact`.
- **`tutor_contact`** is unchanged. New tutors get a row keyed by the slug reserved when they apply.
- **Storage bucket `tutor-photos`**: public read. Writes only through the server, with the service role.
- **Seed Maryam** as an `approved` row, using the values in `src/lib/constants/tutors.ts`. Her contact
  row already exists.

## 2. Server layer (`src/lib/server/tutors/`)

- **`store.ts`:**
  - `insertApplication`, `getBySlug`, `getByConfirmToken`, `getByEditToken`, `listByStatus`,
    `approve`, `reject`, `setHidden`, `saveEdit` (writes `pending_changes`), `applyPendingChanges`.
  - A `toTutor(row)` mapper that returns the existing `Tutor` shape, plus `photoUrl` and
    `price {amount, currency}`.
  - `listApprovedTutors()`, cached with the existing `getCached` / `setCached` in
    `src/lib/server/redis.ts` under a new `CACHE_KEYS.TUTORS_APPROVED`, about 10 minutes.
    `deleteCached` runs it again after every approve, edit approval or hide.
- **`profile-form.ts`:** `parseTutorProfileForm(form)`, the same pure pattern as
  `parseEnquiryForm` / `parseWaitlistForm`: a `website` honeypot, `{ok:true}` / `{ok:false, error}` /
  `{ok:'spam'}`, and trim-and-clip helpers. Rules:
  - Name 2–120 characters. First name is the first word, or a separate field.
  - Country from a fixed list.
  - At least one dialect, checked with `isSelectableDialect`.
  - Headline 10–120 characters.
  - "How I teach" 100–1,200 characters, split into paragraphs at blank lines.
  - Up to 8 credentials, each 200 characters or less.
  - Email: `isValidEmail` plus the stricter regex already used.
  - WhatsApp optional: international digits only, 8–15. Strip `+`, spaces and dashes. Reject a leading
    0 with "include your country code".
  - Price optional, 1–1000, and a currency is required when a price is given.
  - Consent required.
- **`tokens.ts`:**
  - `newToken()`: `randomBytes(32).toString('base64url')`, the pattern from `newInviteToken` in
    `src/lib/server/classroom/store.ts`.
  - `hashToken(t)`: sha256 hex. Only hashes are stored, unlike the plaintext classroom invite tokens.
- **`slug.ts`:** slugify the name, with a `-2`, `-3`… suffix if taken. It must never equal a dialect
  key (`isDialect`). This replaces the module-level guard in `tutors.ts`.
- **`photo.ts`:** checks that the type is jpeg, png or webp and the file is 2 MB or less, the same
  shape as `notesFileError` in `src/lib/classroom/upload.ts`. It uploads to
  `tutor-photos/{profileId}/{random}.webp` and builds the URL with `getPublicUrl`.
  - Storage pattern from `uploadAudioToStorage` in `src/lib/helpers/storage-helpers.ts`.
- **Emails** in `src/lib/server/tutors/emails.ts`: thin wrappers around `sendBrandedEmail` in
  `src/lib/server/email.ts`, like `src/lib/server/classroom/waitlist.ts`:
  - confirm your application
  - application received
  - approved (profile link plus a private edit link)
  - not approved (your note)
  - your edit link
  - edit approved
  - Optional: a "new tutor application" alert to `TUTOR_REVIEW_EMAIL`, if that env var is set.

## 3. Routes

| Route | What it does |
|---|---|
| `/tutors/apply` | The form (shared `TutorProfileForm.svelte`), action `submit`. Rate limits with `consumeRateLimit`: 3 per hour per IP, 2 per day per email. The photo is optional. Inserts the `unconfirmed` row and the contact row, then emails the confirm link (expires in 48 hours). Spam gets the same "check your email" answer. |
| `/tutors/confirm/[token]` | Valid and not expired: set `pending`, record `email_confirmed_at`, clear the token, email "received", and alert you. Shows "Thanks, we'll review it". |
| `/tutors/edit` | Asks for an email and, if a profile exists, emails a fresh edit link (rotating `edit_token_hash`). The answer is the same either way. Rate-limited. |
| `/tutors/edit/[token]` | The same form, pre-filled. Submitting writes `pending_changes`. Also has a "hide my profile" / "show it again" toggle, which takes effect immediately with no review. |

All four use `seo.noindex`, and `/tutors/confirm/` and `/tutors/edit/` are added to
`static/robots.txt`.

**Client-side photo resizing:** `src/lib/utils/resize-image.ts`, written new because none exists. Using
`createImageBitmap` and a canvas, it scales to at most 600 px and exports WebP at about 0.85 quality
before upload. The form uses a manual `fetch` with `FormData`, like `SessionUpload.svelte`, so the
resized `Blob` can be sent.

## 4. Admin review (`src/routes/admin-panel/`)

A "Tutor applications" section, following the existing `approveTutor` waitlist pattern (a guarded
conditional update and an `ADMIN_ID` check in each action):
- It lists pending new profiles and pending edits, showing the photo, every field, the contact email
  and WhatsApp, and a diff for edits.
- Actions:
  - `approveTutorProfile`: optional job title, alma mater and employer inputs. Applies
    `pending_changes` for edits, creates and emails the edit link on the first approval, and clears
    the cache.
  - `rejectTutorProfile`: an optional note, emailed to the tutor.
  - `hideTutorProfile`.

## 5. Read from the database instead of the static array

- **`src/lib/constants/tutors.ts`:** keep the types, `DIALECT_TUTOR_PAGES`, the FAQs and the message
  limits. Remove the `TUTORS` array, `findTutor`, `tutorsForDialect`, `tutorCountsByDialect` and the
  slug guard. Server equivalents go in `store.ts`, built on the cached `listApprovedTutors()`.
- **`/tutors`, `/tutors/[dialect]`, `/tutors/[slug]`, `/tutors/[slug]/whatsapp` and the `contact`
  action** use the store. Everything else stays as it is: `withContactFlags`, contacts, JSON-LD.
- **Two browser-side imports:**
  - `src/lib/components/DialectLanding.svelte`: the 7 dialect hub pages' `+page.server.ts`
    (e.g. `src/routes/egyptian-arabic/+page.server.ts`) return `tutors` (slug, name, headline), and
    the component takes them as a prop.
  - `src/routes/grammar/[dialect=dialect]/+page.svelte`: the same, via its `+page.server.ts`.
- **`src/routes/sitemap.xml/+server.ts`** gets dialect counts and profile slugs from the store.
- **Display:**
  - `TutorAvatar.svelte` shows the photo when there is one, otherwise initials.
  - `TutorCard` and the profile page show "From $15 / lesson" when a price is set.
  - `tutorPerson()` in `src/lib/helpers/tutor-seo.ts` adds `image`.
- **Copy:**
  - The FAQ "I teach Arabic. How do I get listed?" and the "Teach Arabic? Get listed" links point to
    `/tutors/apply`.
  - The profile page says "Qualifications are provided by the tutor".

## Verification

- **`vitest`:**
  - New tests: `profile-form.test.ts` (rules, honeypot, WhatsApp normalizing, price and currency),
    `tokens.test.ts`, `slug.test.ts` (dialect clash, suffixes), a `toTutor` mapper test.
  - Updated: `tutor-seo.test.ts` (photo `image`).
  - Existing tutor, SEO and nav tests still pass.
- **`svelte-check`:** no new errors. Svelte autofixer on every new or changed component.
- **Dev server, end to end** (using your own email):
  - Apply with a photo and price, and get the confirm email.
  - Open the link: the row becomes `pending` and doesn't appear on `/tutors`.
  - Approve in the admin panel, logged in as admin: the profile appears on `/tutors`, its dialect
    page, the hub page section and the sitemap, and the approval email arrives with an edit link.
  - Edit through that link: the live profile stays unchanged until the edit is approved.
  - Hide or show the profile.
  - Request a new edit link from `/tutors/edit`.
  - The contact form and WhatsApp button work for the new tutor.
  - Maryam's page is unchanged.
- **Database:** confirm the RLS and grants on `tutor_profile` with the same query used for
  `tutor_contact`, and that the photo URL loads.
- **Checks on what ships:** the page HTML contains no contact details, and the repo diff contains none
  either. The repo is public.
- **Finish:** commit and open a PR to `master`.
