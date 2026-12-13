# CLAUDE.md

## Project overview

A vocabulary learning game for children (~7 years old) learning English. Built with SvelteKit 3 + Svelte 5 (runes mode) + TypeScript 6 on Vite 8, Node 26 and pnpm. Outputs a static SPA via `@sveltejs/adapter-static` 4.

Stack notes (SvelteKit 3):
- No `svelte.config.js`: SvelteKit and vite-plugin-svelte options are passed to `sveltekit({...})` in `vite.config.ts`.
- Import app code with `#lib/...` and the file extension (`#lib/state/grade.svelte.js`, `#lib/components/Quiz.svelte`); `$lib` no longer exists (`imports` in `package.json`).
- Page state comes from `$app/state` (`page.params`, `page.url`), never `$app/stores`.
- `tsconfig.json` extends `$app/tsconfig`; `e2e/` and `scripts/` have their own tsconfig.

The app has six English games (Learn, Pexeso, Quiz, True/False, Memory Chain, Speech), five math games (Learn, Pyramids, Cauldron, Train, Příklady) and one Prvouka game (Kolik je hodin?, a clock), the English ones over word categories loaded per grade from `static/content/grade-<id>/english/words.json`. Users can also create a custom word selection from any combination of categories/words.

Optional accounts (docs/plans/accounts.md, F1 to F3 done; setup in docs/accounts-setup.md): a child may log in to have games recorded; logged-out play is exactly as without accounts and makes no request. The API is a framework-free core in `server/core/` run by Cloudflare Pages Functions (`functions/api/[[path]].ts`) with the data as JSON files in R2 (see Architecture: storage and server).

## Commands

```bash
pnpm dev             # Dev server at localhost:5173
pnpm dev:https       # Dev server on the network over https (self-signed; the browser warns once), for Speech on phones
pnpm build           # Static build → build/
pnpm preview         # Preview production build
pnpm check           # Type checking (svelte-check)
pnpm lint            # Prettier check + ESLint (no warnings allowed)
pnpm format          # Prettier write
pnpm test:unit       # Vitest
pnpm test:e2e        # Playwright: builds, serves build/ on E2E_PORT (default 4317)
pnpm check:node      # tsc for scripts/, e2e/, functions/ and server/
pnpm exec playwright install chromium   # once, before the first e2e run
pnpm verify          # check, check:node, lint, test:unit, test:e2e; CI runs the same in parallel jobs (one e2e job per domain)
pnpm test:e2e e2e/math/   # one domain's e2e tests only

python scripts/generate-audio.py   # Generate TTS audio for all words

pnpm dev:api         # build, then the app with the API (wrangler pages dev, local R2) on localhost:4319
pnpm serve:node      # the build and the API on Node, data in a folder (SESSION_KEY, PUBLIC_ORIGIN, DATA_DIR); not deployed
pnpm user:add anicka --name "Anička" --grade 2   # accounts and data in R2: user:passwd, user:pin, user:remove,
pnpm data:pull       # user:rebuild, data:pull, data:push, data:backup; --local, --preview, --dir <folder> (docs/accounts-setup.md)
pnpm bench:pbkdf2    # password hashing time in workerd and Node (F0); bench:results, bench:parent: API CPU
```

## Architecture

### Multi-app structure

Every subject lives under a grade (D1): `/[grade=grade]/english`, `/[grade=grade]/math`, `/[grade=grade]/world` (Prvouka, grade 2 only).

- `/` redirects to the stored grade (`storedGrade` in `src/lib/state/grade.svelte.ts`, key `hrave-uceni:grade`), or to the grade picker `/grades` before the first choice or when the stored grade no longer exists
- `/grades` is the only place that changes the stored grade (D11); links and legacy redirects to another grade never do
- `/[grade]` lists the grade's subjects, or "Zatím tu nic není" when it has none (D3), with a badge "🎒 1. třída · změnit" to the picker; `/grades` and `/[grade]` share `LandingScene` and `LandingCard`
- `/login` logs in (accounts, A6); `/[grade]/me` is "Můj pokrok" of a logged-in child (F1: the name, "Ukládá se později", "Odhlásit"); logged out it redirects to the grade
- `/english/*` and `/math/*` are old URLs from before grades: `legacyTarget()` (`src/lib/legacy.ts`) sends them to `/1/...` in one hop, query kept (`/english/custom/latest/*` to `/1/english/custom/*`)

Each subject has its own layout (`src/routes/[grade=grade]/<subject>/+layout.svelte`). The root layout (`src/routes/+layout.svelte`) is generic: global CSS, theme, settings.

### Routing

**All routes must be in English.** UI text stays Czech, but URL segments are English.

No `paths.base` is configured. Routes are explicit filesystem paths under `src/routes/[grade=grade]/`.

Route patterns (all under `/[grade]`):
- `english/[wordSet]` game menu, `english/[wordSet]/[game=englishGame]` one page for every game (component map), `english/[wordSet]/results`; a word set is a category id or `custom` (the last custom selection)
- `english/custom/select`: the custom word picker (D5)
- Math: `math/learn/[type=arithmeticKind]`, `math/pyramids/[type=pyramidKind]`, `math/cauldron/play`, `math/train/play`, `math/problems/play`
- Prvouka: `world` (menu), `world/clock` (settings and faces), `world/clock/[type=clockKind]` (`digital`, `analog`)

Game modes: `learn`, `pexeso`, `quiz`, `truefalse`, `chain`, `speech`. The matchers (`grade`, `englishGame`, `arithmeticKind`, `pyramidKind`, `clockKind`) are in `src/params.ts` (Node loads it alone during the build, so it repeats the config lists; `src/params.test.ts` keeps them equal). An unknown grade, category, game or type is the 404 page (`src/routes/+error.svelte`). A subject, game or variant that exists but is not enabled in the grade redirects to the grade home (D6, `src/lib/grade-guard.ts`, called by the loads); menus show only what the grade enables.

An unknown word set is a 404; `custom` with nothing left to play redirects to the picker.

URLs come from `routes` in `src/lib/routes.ts`, built with `resolve()` from route ids (type-checked; `svelte/no-navigation-without-resolve` is an error). Every builder takes the grade, from `data.grade` (the `[grade]` layout) or `params.grade` in loads:

```typescript
routes.gradeHome('1')                                        // → '/1'
routes.english.home('1')                                     // → '/1/english'
routes.english.wordSet('1', 'unit5')                         // → '/1/english/unit5'
routes.english.game('1', 'unit5', 'quiz')                    // → '/1/english/unit5/quiz'
routes.english.results('1', 'unit5', { correct: 8, total: 10, mode: 'score' }, 'quiz')
                                                             // → '/1/english/unit5/results?correct=8&total=10&game=quiz'
routes.english.wordSet('1', CUSTOM_WORD_SET)                 // → '/1/english/custom'
routes.math.pyramid('1', 'mixed')                            // → '/1/math/pyramids/mixed'
routes.world.clock('2', 'analog')                            // → '/2/world/clock/analog'
```

Game components never navigate: they take callbacks (`onfinish(result)`, `onexit()`, `onselect(...)`) and the route page calls `goto(routes...)`. ESLint forbids `$app/navigation`, `$app/state` and `#lib/routes.js` in `src/lib/components/**`.

Static adapter uses `index.html` as the SPA fallback (`ssr: false`, `prerender: false`); adapter options are in `sveltekit({...})` in `vite.config.ts`.

### Layout

Every subject layout renders `SubjectLayout subject="<id>" grade={data.grade}` (`src/routes/[grade=grade]/SubjectLayout.svelte`: the header from the load data, `keepScrollArea`, `pageTransitions`, `slowNavigation` and `{#key grade}` around the page; `src/routes/layouts.test.ts` fails on a subject layout that renders anything else), which renders `SubjectShell subject="<id>"` (it sets `data-subject`, the subject accent, see Design system) with `AppHeader`, a **sticky header** (fixed height 56px, doesn't scroll):
- Back/Home link (absolute-positioned left, a secondary pill; on screens up to 600px an icon button with `aria-label`); its target is `back` from `load` data (subject layouts set it, sections and pages override it), never computed from the URL
- Centered subject icon and title ("hravě" in the subject ink) + the grade name and `subtitle` from `load` data ("1. třída · Unit 1 – Škola", `subjectHeader()` gives `gradeName`, `section` and `sectionIcon`; a load sets `subtitleIcon` to an icon id; a section starting with an emoji (a unit's, the custom selection's ✨) shows it in a small disc like an icon's). Phones show only the section when there is one; in a game the section takes the title's place and wraps rather than being cut. Icons sit on the optical centre of their text: each text run is trimmed to cap height and baseline (`text-box: trim-both cap alphabetic`), the title row centres its icon, the section icon sits on its first line's centre (`--cap-mid`, also when it wraps); `e2e/app/header.spec.ts` measures it (within 2px) at 360, 390 and 1280px
- Game timer chip (medal + time, absolute-positioned right, visible during every game)

With a mouse (`(hover: hover) and (pointer: fine)`) only the content under the header scrolls (`SubjectShell`): the scrollbar starts below the header and never moves it. `keepScrollArea` (`src/lib/scroll-area.ts`, called by `SubjectLayout` for every subject) puts the area at the top on a new page and back where it was on back/forward. Touch screens scroll the page as before. Heights from the viewport use `svh` or `dvh`, never `vh` (the large viewport on phones: the page would scroll by the address bar's height); `tokens.test.ts` is the guard, as Chromium's phone emulation has no address bar. `e2e/app/fit.spec.ts` checks that short pages have no extra space of any other kind.

Page changes (`src/lib/page-motion.svelte.ts`, called by `SubjectLayout`): `pageTransitions` lifts the content under the header 8px into place in 200ms, a transform only, never a fade (see Common pitfalls: glass) (Web Animations, id `page-enter`, duration from `motion()`, so 0 with reduced motion); not on the first load or a query change, never between game rounds (they do not navigate). `slowNavigation()` turns true when a navigation has waited 400ms (`SKELETON_DELAY_MS`: a faster load shows nothing, so nothing flashes) (a load fetching content); `SubjectShell loading` then shows `PageSkeleton` under the header; when a subject is entered from outside, the root layout shows the target subject's `SubjectShell` (header with the way back, motif) with the skeleton (`routeSubject()` in `src/lib/subject-route.ts` names the subject of a route id, from `SUBJECTS`), elsewhere `PageSkeleton header`. The page stays mounted, hidden. A first load waits for its content before anything renders: `app.html` sets the theme class on `body` before the first paint (an inline script reading `hrave-uceni:theme` as stored, else the time of day; `src/lib/state/theme-boot.test.ts` keeps its rule equal to `timeOfDayAt`) and shows a header bar and card placeholders (`#boot`) once the start has taken 400ms (hidden before, so a fast load shows only the sky), which the root layout removes when it mounts. e2e: `e2e/app/loading.spec.ts`. A new game page returns `play: true` from its load (`App.PageData.play`), so it shows no motif; `e2e/app/motion.spec.ts` lists menus with it and games without.

The grade page (`/[grade]`) and the picker (`/grades`) are outside the subject layouts, so they have no sticky header; both use `LandingScene`.

### Data flow

1. `[grade=grade]/english/+layout.ts` checks the grade has English (D6), then loads and validates the words once (`loadContent` from `src/lib/content/load.ts`) → `data.categories`
2. `english/[wordSet]/+layout.ts` resolves the word set: a category (unknown → `error(404)`) or `custom` (nothing left → redirect to the picker). It gives `data.words`, `data.wordSetId`, `subtitle` and `back`; the `[game]` page's `load` sends a word set too small for the game (`minWords`) back to the menu and loads the dictionary for Speech
   - Speech pages load the dictionary, `math/cauldron/play` and `math/train/play` their content, all in `+page.ts`; no component calls `fetch`. Missing or invalid content is an `error(500)` shown by `src/routes/+error.svelte`
3. Components receive `words: Word[]` as props and report the end with `onfinish(result: GameResult)`
4. Results travel in the URL (`?correct=N&total=M&time=S&mode=X&game=G`, `src/lib/results.ts`; `game` names the English game so the results page offers "🔄 Hrát znovu", an old URL without it offers the menu only), so a refresh keeps them; the results page's `load` rejects a result no game writes (total 0, more correct than total, unknown mode, bad time) and redirects to the menu

### Custom word selection

- Picker at `/[grade]/english/custom/select` lets users select words from any category (includes "select all")
- Selection is a list of word ids per grade (D4): `gradeSelection(grade)` in `src/lib/state/selection.ts` (persisted as `hrave-uceni:grade-<grade>:custom-words`), looked up only in that grade's words; `selectedWords(ids, categories)` looks them up, once each, skipping ids that no longer exist
- `/[grade]/english/custom` is the menu of the last selection; its games get the selected words as `data.words` from `[wordSet]/+layout.ts`
- Picker pre-selects previously chosen words on revisit

### Game registry

`src/lib/curriculum/games.ts` describes every game and subject: name, icon, description (may depend on the card language), card look, `minWords` and variants. The English game menu, the math menu and the grade's subject list render from it, filtered by the grade; menu cards are `MenuCard` links (`<a href>`). A game whose `minWords` the word set cannot fill with distinct words (`hasRound`: no two with the same English or Czech text) shows disabled with the reason, and its URL goes back to the menu.

### Grades

`src/lib/curriculum/grades.ts` (`GRADES`) says which subjects, games (in menu order), variants, content files and setting overrides each grade has; grade 2 has English with its own words, Math with Pyramids and Cauldron to 100 (D13) and Příklady, and Prvouka with the clock; a grade without subjects shows an empty state (D3). Lookups are in `src/lib/curriculum/index.ts` (`getGrade`, `gradeSubject`, `gradeGames`, `gradeVariants`, `gradeContent`, `GRADE_IDS`). `grades.test.ts` checks every entry: registered games and variants, the content each game needs exists and validates, overrides only on number settings and inside the registry limits (Cauldron max at least 5).

### Primary language setting

`primaryLanguage` in `src/lib/state/language.svelte.ts` (`persisted`, global, not per grade; key `hrave-uceni:primary-language`). Read and set `.value`.

- Toggled in the settings panel of the game menu (`GameMenu.svelte`)
- Values: `'cs'` (default) or `'en'`
- Affects games where it makes sense: Quiz, True/False, Learn, Memory Chain; in Pexeso only the colour (the primary-language cards' words in `--word-primary`)
- When primary is Czech: question/card shows Czech text, answers in English
- When primary is English: question/card shows English text (no emoji icons; use the ❓ placeholder), answers in Czech
- Primary text is displayed large + orange (`--word-primary`, never the red of a wrong answer), secondary text small + dark (Memory Chain: the cards to remember orange, the cards to sort dark; e2e `english/games.spec.ts`)

### Navigation

Route pages and layouts navigate with `goto(routes...)` or `<a href={routes...}>`. The header's back link goes to `page.data.back`.

Games pass `destroySignal()` (or a `sequence` signal from it) to every `speakWord` and `playEffect`, so their speech and sound effects stop when they are destroyed. `onDestroy(cancelSpeech)` stays in the game components as a backstop; never put `cancelSpeech` in a layout.

### Speech (TTS)

`src/lib/speech/tts.ts`: two-tier TTS with pre-generated audio files and Web Speech API fallback.

**Pre-generated audio** (primary):
- Word audio in `static/audio/words/`, named by word id: `{id}_en.mp3` and `{id}_cs.mp3` (a homonym such as `cold-adj` has its own files)
- File names come from `src/lib/audio/keys.ts` (`wordAudioPath`); the script uses the same rule. Language suffix uses underscore: `pencil-case_en.mp3`
- Generated via `scripts/generate-audio.py` using Edge TTS (see below)

**Public API:**
- `speakWord(word, lang, signal?)`: speaks a vocabulary word, looks up `/audio/words/{id}_{lang}.mp3`; Web Speech says `spokenText(word, lang)`
- It resolves a `SpeakStatus`: `done`, `cancelled` (newer speech, `cancelSpeech()` or the signal aborted) or `failed` (no file and no Web Speech). Only `failed` audio falls back to Web Speech; an AbortError from `play()` is `cancelled`.
- `speakText(text, lang, signal?)`: says any text with Web Speech only (no file), for phrases made at run time (the clock's time in words, `spokenTime`) and story texts (`ReadAloud`: the Cauldron's intro and customers); same `SpeakStatus`, `failed` without Web Speech
- `ReadAloud.svelte`: a text read aloud in Czech on tap (a button with 🔊 at its end; its name is the visible text plus "(přečíst nahlas)" for screen readers, so voice control finds it by what it shows), speaking look while it speaks, the same text ignored while it speaks, stopped when it is destroyed or its text or `turn` changes (the Cauldron passes the round, so the same line in the next round is not read on); never reads by itself. `StoryIntro` takes it through its optional `read` prop (the text)
- `cancelSpeech()`: stops any playing audio and Web Speech; the pending promise resolves `cancelled`
- `Language` type: `'en' | 'cs'`

**Web Speech API** (fallback):
- Used when no audio file exists or playback fails
- `synth` is `null` on server and in browsers without `speechSynthesis`; all functions are null-safe
- Voice selection scores voices by quality keywords (Natural > Online > Google > Microsoft > default > eSpeak)

**Generating audio files:**

```bash
python scripts/generate-audio.py
```

Requirements: `pip install edge-tts pydub audioop-lts` + ffmpeg and ffprobe on PATH.

The script reads every `words.json` under `static/` (as the content tests find them), generates EN (en-GB-SoniaNeural) and CS (cs-CZ-VlastaNeural) mp3 files and trims leading/trailing silence. `static/audio/manifest.json` records what each file says: a missing file or a changed text is generated, an existing file without an entry is recorded as it is, files and entries of removed words are deleted (any mp3 no word needs). Files and the manifest are written atomically, so an interrupted run leaves no broken file. `--dry-run` lists the work and writes nothing. A content test fails when the manifest does not match the current texts. Delete a file to regenerate it anyway.

### Sound effects

`src/lib/audio/effects.ts`: short feedback sounds synthesized with Web Audio in the browser (no files, nothing to generate). The app never speaks feedback phrases; games play an effect and then, where they did before, still say the right word.

- `Effect`: `'correct'` (three rising xylophone tones), `'wrong'` (two marimba tones down), `'finish'` (fanfare)
- `EFFECTS` holds the notes of each (start, MIDI pitch, waveform, length, gain, overtone); `voices(effect)` gives the oscillators, `effectLength(effect)` its length in seconds. All pure and unit-tested.
- `playEffect(effect, signal?)` resolves an `EffectStatus`: `done` after the effect's length (a timer, so audio never stalls a game), `cancelled` when the signal aborts (its oscillators stop), `failed` when it cannot sound: no Web Audio (SSR, old browsers), no user gesture yet (skipped at once where `navigator.userActivation` exists, otherwise treated like a context that does not start; it never sounds late over another effect), or a context that does not start within 1 s (after one such wait, later effects are skipped at once until it runs). One shared `AudioContext`, created on first use and started when suspended or interrupted.
- Effects are not speech: `cancelSpeech()` leaves them alone and they do not stop speech; the caller's signal stops them.

Where they play:
- Quiz, True/False, Speech: `correct` or `wrong` in the answer flow (`runSteps`), then the right word is said as before (Quiz and True/False after either answer, Speech after a wrong one)
- Pexeso: `correct` for a found pair; the board stays open while it plays, the last pair's effect ends before the results
- Memory Chain: `correct` or `wrong` when the order is checked
- Results page: `finish` for every medal
- Clock: `correct` or `wrong` for each answer; `finish` from `GameDone`
- Math: Learn and Train answers, Cauldron brews (`correct` only for a perfect brew), Pyramid check (`wrong` with a wrong cell, `finish` when solved), Příklady answers (`correct` or `wrong`; a wrong answer is never told, as in the clock); `GameDone` plays `finish` when the done screen appears. Math effects are not awaited: the game's own pauses run as before.

e2e installs a recording `AudioContext` (`e2e/fakes.ts`); `effectLog(page)` (`e2e/fixtures.ts`) names the effects played, by their notes.

### Game timer

`src/lib/state/timer.svelte.ts`: the `timer` object (runes) shown in the sticky header (top right).

- Every game shows it, math and clock included
- `timer.start()`: resets and starts (in `onMount` of each game component, and again on "play again")
- `timer.stop()`: freezes the time (when the game finishes)
- `timer.hide()`: hides and resets (in `onDestroy` of each game component)
- `timer.seconds`, `timer.visible`, `timer.icon` are reactive; `formatTimer()` gives `MM:SS`, capped at `99:59`

### Accounts (optional)

docs/plans/accounts.md has the decisions (A1 to A20), docs/accounts-setup.md the Cloudflare setup and the owner's scripts.

- **Request budget (A2)**: logged out, zero requests. Logged in: the progress once per app start (`startAccount()` in the root layout) and once after logging in (the login answers only the profile), results in batches at a game end at most every 2 minutes (`SEND_EVERY_MS`) and with `sendBeacon` on page hide, never during a game or on navigation. Only `src/lib/state/account.svelte.ts` calls the API (`API`); `src/lib/state/recording.guard.test.ts` fails on any other file naming `/api/` or `sendBeacon`, and every e2e test fails on an `/api/` request unless it installs a fake API (`fixtures.ts`; `fakeApi` in `e2e/app/accounts.spec.ts`, which counts the requests).
- **Pure shared logic** in `src/lib/progress/` (relative imports only, so the Functions bundle it): item keys (`items.ts`, A9), the batch format and its strict parser (`batch.ts`, `GAME_IDS`), the R2 files and their parsers (`files.ts`), applying a batch to progress.json and a history day and rebuilding from history (`apply.ts`; levels per A10: a first answer sets 2 right or 1 wrong; best result per game and variant; `recent`, the games of the last 10 days; at most `MAX_ITEMS` items), what the app shows of it (`summary.ts`: stars, words known, counts per subject, this week). The app applies a stored batch to its cached progress with the same code; the API answers only batch ids. Not to be confused with `src/lib/progress.ts` (the pills).
- **Recording**: a game makes `const record = gameRecorder('<subject>:<game>', variant?)` (`src/lib/state/recorder.ts`) during init and calls `record.recordAnswer(item, right, round)` where it judges a round's first try (a later call for the same round is ignored), `record.recordGame(result)` at its end, Learn and Pexeso `record.recordPractice(item)`. All are no-ops logged out and outside the account's grade (`claimPlayGrade` from `SubjectLayout`: its release clears only its own claim, so subject to subject keeps recording). Items: `englishItem(wordId, englishDirection(primary))` (`say` for Speech), `mathItem(a, op, b)` (a Pyramid cell is `cellFact`), `clockItem(kind, task, minutes)`. `recording.guard.test.ts` fails on a game that does not.
- **Queue** (`src/lib/state/results-queue.ts`, `hrave-uceni:results-queue`): games, then sealed batches with an id in an outbox until the API answers (a batch sent twice is stored once); a beaconed batch stays until the progress lists its id; a failed send (offline, 429, 5xx) keeps all and sets "Ukládá se později" (`account.savingLater`); a batch the API refuses (another 4xx, such as 422) is dropped with a console warning; batches are cut at 50 games, 300 answers and 48 KB. Two tabs: every change reads the stored queue again before writing.
- **Progress shown (A11, A12, F2)**: `account.shown` is the cached progress with the queue's games not sent yet applied (the same `applyToProgress`), so stars and counts follow a game at once, with no request. Only logged in and in the account's grade (`gradeProgress`, `cardStars`, `unitProgress` in `src/lib/state/shown-progress.ts`); logged out the cards look exactly as before. `MenuCard` takes `stars` (0 to 3, drawn by `Stars.svelte`, the done screen's stars, small; aria "Nejlepší výsledek: 2 ze 3 hvězd") and `known` ("umím 6 z 10" with a bar, once a word is known). A game card shows its best in the variant (an English game's variant is the word set: the English games pass `wordSet` to `gameRecorder`; the custom selection's menu shows none, as it changes), a section card the best of its variants; games whose done screen has no stars (English Learn, the Pyramid: `STARLESS_GAMES`) show none. A word is known when every direction it was played in (`cs-en`, `en-cs`, `say`) is at level 4 (`wordLevel`: the lowest of them). "Můj pokrok" (`/[grade]/me`): the greeting with the display name as given, the owl dressed for the last subject played (`lastSubject`, plain before any game), per subject "umím 42 slovíček", "učím se", "nejde mi" with a bar (never a zero count: only the non-zero parts; no percentages; math by fact, the clock by kind of task), "Tento týden" (games since Monday, local time, and their answers and practised items; never compared), "Ukládá se později", "Odhlásit". The practice, album and "Něco nového" tiles come in F4 and F5.
- **API** (`server/core/`, routes in `router.ts`; see Architecture: storage and server): the user is only the one in the signed cookie (`hu_session`, `server/core/session.ts`, `SESSION_KEY`), the grade written is the user's from user.json; every POST needs `Origin` equal to the site's (403 otherwise); a login attempt is claimed in user.json (a conditional write) before the password is checked, 5 recent failures wait 30 s; times off the device clock become the server's; history per day plus `history/index.json` (each game notes when each of its batches arrived, `parts`, so `user:rebuild` replays games and parent changes in the order the API applied them); files are written whole with a version condition and retried (`server/core/store.ts`), each plain object on one compact line (`formatFile`). `pnpm bench:results` measures the worst realistic results request (keep it well under 5 ms CPU). Unit tests: `tests/unit/api/` on the memory store, `tests/unit/server/` (the store contract on every store, the router, the core's import guard).
- **Parent view (A5, A19, F3)** `/[grade]/me/parent`, linked small as "Pro rodiče" under "Odhlásit" on "Můj pokrok": a "Pro rodiče" step (no PIN) or a PIN pad (`ParentGate`, `NumPad`, `gameKeys`); `POST /api/parent/unlock` gives a 30-minute parent token kept in memory only (`src/lib/state/parent-api.ts`, sent in `x-parent-token`; leaving the page forgets it), bound to the user, `sessionVersion` and `pinVersion` (a PIN change locks it). A PIN try is claimed in user.json before it is derived, 5 wrong wait 60 s; `pnpm user:pin <login> [--clear]` sets it. Requests: opening is unlock plus `GET /api/parent/:grade?month=YYYY-MM&progress=1` (the month's history days and progress.json as stored, a bundle of raw bytes behind a header of lengths, `src/lib/progress/bundle.ts`; the API parses none of it) plus another month only when the last 30 local days reach into its files; "Starší měsíc" one more; "Umí to" / "Vynulovat" for the selected rows one request (`POST /api/parent/:grade/items`, 1 to 100 items, after a confirm; the app shows the items as the API answers them), kept in the day's history as `actions`. The child's pages never call the parent API (`recording.guard.test.ts`: only the parent page imports `parent-api.ts`). Shows (`ParentItems`, `ParentHistory`): the last 30 days as dots, time and games; "Co nejde", one dense row per item (word, direction tag `č→a` / `a→č` / `🎤 vyslovit` with a legend, ✓ and ✗ counts, last seen), English by unit, math by pattern, the clock by kind (`struggleGroups`), groups worst first, the first 15 rows of a subject open (`shownRows`), the rest behind "Zobrazit všech N"; rows are selected (the shared `.is-chosen`) and one sticky bar reads them (🔊, a `reader`), marks them known or resets them; "Vývoj", words known per week; "Historie", a line per day opening to its games and wrong answers (`pen → „pencil“`, `g` on a wrong answer in the batch: Quiz, Speech, math games and the clock). Days are the child's local days everywhere (`localDay` in `src/lib/progress/parent.ts`: calendar, history, today, last seen, weeks); the files stay named by UTC day. Print (`@media print`, `.no-print`) shows every row of "Co nejde" as a dense table. Pure rules in `src/lib/progress/parent.ts` (unit-tested), names in `src/lib/parent-names.ts`; e2e `e2e/app/parent.spec.ts` with `e2e/parent-fake.ts` (request counts, `manyStruggles` for 60 words). `pnpm bench:parent` measures the heavy month.
- Stored in the browser: `hrave-uceni:account` (the profile; the cookie is httpOnly), `hrave-uceni:account-progress`, `hrave-uceni:results-queue`.

### Architecture: storage and server

The API is one framework-free core; hosts and storage are adapters around it, so moving off Cloudflare is configuration, not a rewrite.

- **Core** (`server/core/`): handlers are plain functions `(request: Request, ctx: Context, params) => Promise<Response>` (`http.ts`: `Context` is `{ store, secrets, now, log }`), all routes in one table (`ROUTES` in `router.ts`, `handle(request, ctx)`), the store interface and the JSON layer on top of it (`store.ts`: `readFile`, `updateFile` with retries, `writeFile`), passwords and sessions. **The core never imports a provider or a runtime**: no Cloudflare types, no `node:` modules, nothing from `functions/` (`tests/unit/server/core.guard.test.ts`; it is type-checked with the Workers types in `functions/tsconfig.json` and the Node types in `server/tsconfig.json`).
- **Store** (`Store` in `server/core/store.ts`, our own terms): `read(key)` gives `{ text, version }` or null, `write(key, text, { ifVersion } | { ifAbsent })` gives the new version or null on a conflict, `delete(key)`, and `list(prefix)` only where listing is cheap (optional). Adapters: `r2Store` (`functions/_lib/r2-store.ts`, etags and `onlyIf`), `fsStore` (`server/fs-store.ts`: a folder with the bucket's layout, temp file and rename, content-hash versions, a per-key lock in the process), `MemoryStore` (`server/core/memory-store.ts`, tests and benches), `wranglerStore` (`scripts/r2.ts`, the owner's scripts; no conditional put, no listing).
- **Hosts**: Cloudflare Pages only wires (`functions/api/[[path]].ts`: `env.DATA` to `r2Store`, `SESSION_KEY` to `secrets`, `handle`); `server/node.ts` (`pnpm serve:node`, `SESSION_KEY`, `PUBLIC_ORIGIN`, `DATA_DIR`, `BUILD_DIR`, `PORT`; the host is `server/node-server.ts`) serves `build/` and `/api/*` through the same core with `fsStore`, not deployed. The scripts take `--dir <path>` to manage such a folder instead of R2.
- **Add an endpoint**: a handler in `server/core/` (use `guarded`, `json`, `error`, `foreign` for POSTs, `sessionUser`), a line in `ROUTES`, unit tests on `MemoryStore`. Nothing in `functions/` changes.
- **Add a store**: implement `Store` (conditions must be atomic for the API's writes) and add it to `STORES` in `tests/unit/server/store.contract.test.ts` (absent keys, conditional writes, conflicts, parallel updates, an API flow; R2 runs there through Miniflare).

### Stored state

- `src/lib/state/storage.ts`: `appStorage`, a localStorage wrapper that never throws (blocked or full storage falls back to memory). Never use `localStorage` directly.
- `src/lib/state/persisted.svelte.ts`: `persisted(key, { parse, default })`, a reactive `.value` read lazily from storage; invalid values give the default. Assign new values, do not mutate.
- `src/lib/state/migrations.ts`: ordered steps run by `init` in `src/hooks.client.ts` before the app starts; the version is in `hrave-uceni:storage-version` (v2: selection as ids; v3: settings and selection moved to grade 1). Steps are frozen: they keep their own copies of keys. Keys outside the `hrave-uceni:` prefix are never touched.
- Game settings (word counts, math limits, clock choices): defined once in `src/lib/curriculum/settings.ts`. Kinds: `number` (min, max, default), `boolean`, and `enum`, a choice from fixed `options` (numbers or strings, such as the clock's `to-clock` / `to-words` / `mixed`); `normalizeTrain` keeps train min ≤ max; `normalizeProblems` keeps the Příklady min ≤ max and, with addition, `2 · min ≤ result max` (`problemsMinCap` limits the menu's min). Settings are per grade (D2): a grade's overrides in `grades.ts` change limits and defaults. Read and write them with `subjectSettings(grade, 'english' | 'math' | 'world')` from `src/lib/state/settings.svelte.ts` in route pages: `get(id)`, `set(id, value)` (made valid, related values follow), `def(id)` for the limits in force. Stored as `hrave-uceni:grade-<grade>:en:<setting>`, `...:math:<setting>` and `...:world:<setting>`. Grade overrides change number settings only. Game components get the values as props (`maxWords`, `pairs`, `cards`), `GameMenu` gets the settings object; components never pick a grade.
- `src/lib/state/theme.svelte.ts`: `theme.preference` (persisted) and `theme.timeOfDay`; `auto` re-checks the clock every minute.
- Rune unit tests (`*.svelte.test.ts`) need `// @vitest-environment jsdom`.

**Scoring config** is centralized in `src/lib/data/scoring.ts`:
- `ScoringMode`: `'score' | 'pexeso' | 'chain'`
- Score-based: Quiz, True/False (≥90% 🥇 / ≥60% 🥈 / <60% 🥉)
- Time-based, per unit played: Pexeso (<20s / <40s / ≥40s per pair), Memory Chain (<10s / <20s / ≥20s per card, but only if all correct)
- `ScoreIcon` component: renderless, sets timer icon reactively based on game mode and elapsed time
- `getTimerIcon(mode, seconds)`: returns medal emoji for current time

### Game modes

- **Learn** (`learn`): Vocabulary cards with TTS. Click to hear primary → secondary language. Respects primary language setting.
- **Pexeso** (`pexeso`): Memory card matching game. Find CZ-EN pairs. Time-based scoring. The card back is drawn as in the game's icon (a frame and a star), not an emoji.
- **Quiz** (`quiz`): Multiple choice (4 options). Number of questions from the setting `max-game` (default 10). Respects primary language. English cards show ❓ placeholder until answered, then reveal emoji with flip animation.
- **True/False** (`truefalse`): Shows word + translation (correct or wrong), player decides; the pressed button stays marked while the answer shows, the other calm in the disabled colours. Both languages are spoken. Score-based. Number of cards from `max-game` (default 10).
- **Memory Chain** (`chain`): Shows the cards (2 to 6, setting `max-chain`, default 3) in primary language, player must reorder shuffled target-language cards to match. Drag & drop (mouse + touch). Time-based scoring if all correct, score-based if errors. Its progress is the two steps "👀 Zapamatuj → 🔀 Seřaď" (`chain-steps`), not a bar.
- **Speech** (`speech`): The player says the English word into the microphone; the answer is matched against the dictionary (homophones by equal IPA, digits as number words). Needs a secure context (https or localhost) for the microphone. "🎤 Mluv" is the primary button, "⏭️ Přeskoč" the secondary one, the same height and never wrapped.

Math (variants per grade in `grades.ts`, limits from the math settings):

- **Learn** (`math/learn/[type]`): addition or subtraction with dots, on a glass task card under the attached progress strip; right and wrong show on the card's frame and the problem, never as a tint of the whole game.
- **Pyramids** (`math/pyramids/[type]`): fill the number pyramid (addition, subtraction, mixed). Given numbers are flat tinted cells in the subject ring, empty ones dashed on a ledge; the keypad's confirm key is "OK" ("Zapsat": it writes the cell), the check button "🔍 Zkontrolovat" under the keypad; row signs only in the mixed pyramid. Pyramid, keypad and check fit 360 × 740 and 1280 × 800 without scrolling (`--key-height`, `--key-gap` for `NumPad`; e2e). The done screen scrolls into view under the solved pyramid.
- **Cauldron** (`math/cauldron/play`): how many ingredients are missing for the recipe. The intro story and each customer's line are read aloud on tap (`ReadAloud`); reading never blocks a round or a brew. On phones the pot is small, beside the recipe, so the weighing, spoons and brew button fit 360 × 740 with the tallest recipe (e2e). Enter on a focused button other than a spoon (the customer's line, ✕, brew) is that button's own; on a spoon, with something weighed, it brews.
- **Train** (`math/train/play`): subtraction with wagons. The slider starts at the full train; the answer button stays off ("👆 Posuň a odpověz") until the slider is moved in the round.
- **Příklady** (`math/problems/play`, grade 2; docs/plans/math-problems.md): the problem only (`47 + 28 = ?`), the child types the result; settings smallest and largest number, largest result, operations (sčítání, odčítání, obojí), count. On a glass task card like Math Learn's. A wrong answer stays red with "Zkus to znovu" until changed (✓ off until then), the round goes on until right, only first tries score.

Prvouka (grade 2; docs/plans/clock.md):

- **Kolik je hodin?** (`world/clock/[type]`, `digital` or `analog`): settings `clock-direction` (`to-clock`: the time in words, the child sets the clock; `to-words`: the child reads the clock and types the numbers into "__ hodin __ minut", digital also picks the part of the day; `mixed`: each round drawn at random), `clock-precision` (60, 30, 15, 5 minutes: which times the rounds ask), `clock-count`, `clock-hour-follows` ("Hodinová ručička se posouvá s minutovou", boolean, default on: the hour hand moves on with the minutes like a real clock; off, it points exactly at the hour's numeral, on every dial, settable or shown, handle included) and `clock-wording` ("Zápis času": `minutes`, "hodiny a minuty"; `quarters`, "čtvrt, půl, tři čtvrtě", default). With `quarters` a time on a quarter is said the school way and any other keeps hours and minutes, at every precision (`schoolForm`, `schoolHour`, `SCHOOL_FORM_INFO`): "5 hodin", "čtvrt na 8", "půl 8", "tři čtvrtě na 8" (the next hour, 12 → 1; digits on screen, `spokenTime` says "čtvrt na osm", "půl osmé"); the part of the day follows the time itself ("tři čtvrtě na 5 v noci" is 4:45). to-words on such a time asks a form from four buttons (celá, čtvrt na, půl, tři čtvrtě na; keys C, T, P, H) and the hour said, no minutes (`schoolMistakes`: the form, the hour, the part of the day). Digital asks every time 0:00 to 23:55 on the precision's grid and names the part of the day after the words (hours in words 1 to 12): ráno 🐓 5 to 8, dopoledne 🎒 9 to 11, odpoledne 🛝 12 to 17, večer 🌙 18 to 21, v noci 😴 22 to 4 (`dayPart`, `DAY_PART_INFO`; "12 hodin v noci" is 0:00); to-words digital picks it from five buttons (keys R, D, O, V, N). Analog asks hours 1 to 12, without a part of the day. The words at the top are read aloud on tap (`speakText`, never the icon). The analog clock is set with two handles outside the face (`ClockDial`: hour on the inner ring, minute on the outer, dragged with pointer events, one pointer at a time: `dial-drag.ts`), the +/- buttons (`ClockHand`, beside the clock on wide screens, in the hands' colours `--hand-hour` and `--hand-minute`, lighter in the dark themes) or the arrow keys; the hour snaps to the hour whose drawn hand is nearest (`snapHour(angle, minutes, follows)`; pointing at a numeral gives that hour in both modes), the minute hand always moves by 5 minutes, whatever the precision. A wrong answer never shows or says the right one: "Zkus to znovu", the child's answer stays and its wrong parts (hours, minutes, part of the day, school form, or the hand) turn red until changed; the round goes on until right, and only first tries score (`GameDone`).

### Card speaking behavior

**All cards that are being read aloud must be visually highlighted**, by one shared definition: the component puts `class:speaking` on the card's framed element and styles nothing of it. `.speaking` in `global.css` draws the purple border, the background, the ring (dark themes, `--speaking-ring`) and the `speakPulse` glow; reduced motion stops the pulse, the ring and glow stay. A card joined under its progress strip (`.joined`: Quiz, True/False and Speech) shares the look with the strip, the rings meeting without a seam. A component may add to the glow (`--speaking-glow`, `--speaking-glow-strong`: Memory Chain), never replace the look. The pulse is the card's `animation`, so a card that can be read has no CSS animation of its own (it would restart when the reading ends, the card animating in again): it comes in with a Svelte `in:` transition through `motion()` (Memory Chain's cards) or animates a child. `tokens.test.ts` fails on a component that uses the speaking tokens or `speakPulse` itself, or gives an element with `class:speaking` a CSS animation; `e2e/app/motion.spec.ts` checks the ring at night with reduced motion in every game.

Rules for card click-to-speak:
- **Same card**: cannot be clicked again while speaking (prevents interrupting its own speech)
- **Different card**: clicking a different card interrupts the previous speech and starts new one
- **During answer evaluation** (Quiz, TrueFalse): card is not clickable (`locked` flag)
- One helper applies these rules: `reader(destroyed)` (`src/lib/speech/reader.svelte.ts`). `read(key, steps)` reads a card (its steps, such as Learn's primary word, a pause, the target word, each get the reading's signal; a step resolving `cancelled` ends it), ignores the key being read (`{ restart: true }` when the game reads a card itself), stops the older reading and clears the key when done; `stop()` for an answer or a new round; `class:speaking={r.isReading(key)}`. Keys: Learn the card index, Pexeso the card id, MemoryChain `m:`/`s:`/`r:`/`o:` plus the word id, Quiz `question` and `option:<id>`, True/False and Speech `card`, the clock `time`, `ReadAloud` `text`; the `locked` checks stay in the games
- `src/lib/components/shared-flows.test.ts` fails on a `class:speaking` not taken from `isReading(` and on `speakWord`/`speakText` outside a reader step with a signal other than `destroyed` (an answer flow)

### State in components

Components use Svelte 5 runes (`$state`, `$derived`, `$effect`). Key patterns:

- **Init**: every game starts once, synchronously, from its props when it is created (no `$effect` that restarts it). A new word set or variant remounts it: the `[wordSet]` layout (by word set), the `[game]` page (by game) and the Math Learn, Pyramid and clock pages wrap it in `{#key}`; Cauldron, Train and Příklady have no `{#key}` (their pages take no params; Cauldron and Train get their content from a page load).
- **Round generators** are pure functions with an injected `random` in `src/lib/games/english/` (`pickRound`, `quizOptions`, `trueFalseCards`, `pexesoBoard`, speech matching) `src/lib/games/math/` (pyramid, arithmetic, cauldron, train, stories, problems) and `src/lib/games/world/clock.ts` (clock rounds, Czech time words, answers, dial angles and snapping); deterministic helpers sit next to them (dots geometry, train texts and wagon rows, cauldron colours). A round never holds two words with the same English or Czech text; a True/False decoy is never a valid translation. Components only render and run the flow.

- **Quiz**: Question advancement is imperative (`advanceToNext()` after the answer flow), not reactive. An option is previewed on the first click and confirmed on the second; the preselection resets after 10 s.
- **Pexeso**: Card state is mutated directly on `$state` objects. `locked` flag prevents clicks during match evaluation.
- **Learn**: the reader stops the older reading when the user clicks a different card mid-speech.
- **TrueFalse**: `locked` flag blocks all interaction during answer evaluation. The reader's `stop()` cancels the reading; the answer flow runs with `runSteps` on the destroy signal.
- **MemoryChain**: one reader tracks which card is speaking across all phases (memorize/sort/done).

### Words data

Content lives in `static/content/` (`grade-1/english/words.json`, `shared/cauldron.json`, `shared/train-incidents.json`, `shared/dictionary.json`; paths in the grade config, read with `gradeContent()`), fetched at runtime and editable after the build. Types are in `src/lib/content/types.ts`, validators in `src/lib/content/validate.ts`; `tests/unit/content.test.ts` runs the same validators on the real files.

Word schema: `{ id: string, en: string, cz: string, emoji: string, ipa: string, say?: { en?: string, cs?: string } }`. `say` is what the voice reads when it differs from the written text (`"puzzle"` is read `{ "cs": "pucle" }`); the audio files, the manifest and the Web Speech fallback use it (`spokenText` in `src/lib/audio/keys.ts`). `ipa` is British (the en-GB voice; `əʊ`, `e`, `eə`, no `r` after a vowel) in every file, the dictionary included: the Speech game matches homophones by equal IPA. `id` is mandatory and is the word's identity in every grade and category (games compare and key by `id`, never by `en`): lowercase letters, digits and hyphens (`pencil-case`); homonyms get a suffix (`cold-adj`).
Category schema: `{ id: string, name: string, icon: string, words: Word[] }`

The `id` field is used in URLs; keep it URL-safe (lowercase, no spaces).

### E2E tests

Playwright specs live in one folder per domain: `e2e/english/`, `e2e/math/`, `e2e/world/` (a subject each) and `e2e/app/` (grades, landing smoke test, legacy URLs, not-found and broken content, stored state, theme, scroll, accounts against a fake API). Helpers stay in `e2e/` (`fixtures.ts`, `fakes.ts`, `play.ts`, `data.ts`, `routes.ts`); a spec left in `e2e/` itself fails CI. CI (`.github/workflows/verify.yml`) runs one e2e job per folder with spec files; a folder too slow for one runner gets a file `shards` holding N and runs as N jobs (`e2e/world/shards`). The e2e jobs run in Playwright's Docker image of the lockfile's version (Chromium and its libraries included). The required check is the final `verify` job. Production deploys only after it: on a push to main the `deploy` job calls the Cloudflare Pages deploy hook (secret `CLOUDFLARE_DEPLOY_HOOK`); Cloudflare's own automatic deploys of main are off.

Two projects: `desktop` runs every test; `android` (Pixel 7, touch) runs only the tests tagged `@touch` (`test('...', { tag: '@touch' }, ...)`): one play-through of each game by touch, dragging, and layouts on narrow screens. Tag a new game's main play-through and any test of touch or a phone layout; keyboard tests and variants of the same logic stay desktop only.

The tests run with reduced motion (`reducedMotion: 'reduce'` in `playwright.config.ts`), which the app honours anyway (see Conventions), so nothing waits for an animation.

Time: the fixture installs Playwright's page clock before the app starts (`context.clock.install()` in `e2e/fixtures.ts`). Time still flows as usual, so a test can also install it again with a start time (`page.clock.install({ time })`). Tests never sleep (`waitForTimeout`): after an action that starts a pause (an answer, a found pair, a brew), call `skipPause(page, ms?)` from `e2e/play.ts`. It runs the clock ahead with `runFor` (default `LONGEST_PAUSE`, longer than any pause), which fires every timer due, also timers started on the way, with promise continuations in between: a whole answer flow (wait, effect, word, wait) and what follows (next question, results) happens in one call. Writing a play-through:

- Assert the state the pause shows (the answer marked, "✓ Správně!") before `skipPause`, then the state after it.
- The pause must have started: skip after the screen that starts it is shown (`expect(game).toBeVisible()` before skipping the Cauldron's intro).
- Where the next state is only a step of the flow (a Pexeso pair before the results, the Cauldron's effect before the done screen), skip just that step (`PEXESO_MATCH_PAUSE`, `CAULDRON_BREW_PAUSE` in `play.ts`).
- "Nothing changes by itself": `skipPause`, then assert it is unchanged.
- Skipping moves the game timer on too; a time-based medal from a real play-through is not asserted (results pages test medals by URL).
- A missed skip only makes a test slower (it waits in real time), never wrong, as long as every pause stays shorter than the 5 s expect timeout (the longest flow is about 3 s today).

## Checklists

Run `pnpm verify` after each. The invariant tests (`grades.test.ts`, `games.test.ts`, `params.test.ts`, `content.test.ts`) and type checking name most of what is missing.

### Add a grade

1. Add an entry to `GRADES` in `src/lib/curriculum/grades.ts` (`id`, `name` such as "3. třída", `subjects`; `[]` shows "Zatím tu nic není").
2. Add the id to `GRADE_SLUGS` in `src/params.ts`.
3. For each subject: list its games (in menu order) and variants, its content paths and any setting overrides (number settings only, inside the registry limits).
4. Put new content under `static/content/grade-<id>/...` and run `python scripts/generate-audio.py` for new words.
5. Routes, menus, the picker, settings keys, the selection key, the hub chips (`hubGames`) and the subject cards, icons, owl and motif follow from the config. Add e2e route table rows and play-throughs for the grade, each in its subject's folder (`e2e/<subject>/`).

### Add a subject

1. Add its id to `SubjectId` (`src/lib/curriculum/types.ts`), an entry to `SUBJECTS` and its game registry in `src/lib/curriculum/games.ts`.
2. Add its settings to `SUBJECT_SETTINGS` (`src/lib/curriculum/settings.ts`), its grade entry type to `GradeSubject` (`grades.ts`), and its entries in the per-subject maps: `SubjectTypes` and `REGISTRY` (`src/lib/curriculum/index.ts`, plus a `gradeContent` overload), `REGISTRIES` and `NEEDS` (`grades.test.ts`), `subjectHome` (`src/lib/routes.ts`). Type checking fails until each map has it.
3. Create `src/routes/[grade=grade]/<subject>/`: `+layout.ts` (`requireSubject`, `back`, `subtitle`), `+layout.svelte` (the title and `<SubjectLayout subject="<id>" grade={data.grade}>` around the children, nothing else: it brings the scroll area, page transitions and the loading skeleton; `layouts.test.ts`), the menu `+page.svelte`, game pages, and param matchers if its URLs take values.
4. Its look (Design system; all fail a test until done): accent, ink, tint, ring, icon disc and motif tokens per theme in `global.css` (`[data-subject='<id>']` and the dark `body.evening/night [data-subject='<id>']`, contrast as under Subject accents; `motif.test.ts`), its pattern in `MOTIFS` (`src/lib/motif.ts`: shapes scattered by `drawnMotif`, paths only, contrast checked), its icon id and drawing in `icons.ts` (`subject-<id>`, its `ICON_BG`, `--icon-bg-<id>` for the dark themes; `icons.test.ts`), its owl props and pose in `OWL_SUBJECTS` (`src/lib/owl/owl.ts`, one file per prop in `src/lib/owl/props/`; `owl.test.ts`), `<OwlGuide subject="<id>" menu />` on its menu. `SubjectShell` sets `data-subject` and draws the header icon and motif from these; the hub card follows from `SUBJECTS`.
5. Add its URLs to `routes`; enable it in the grades that have it; add its e2e tests in a new folder `e2e/<subject>/` (route table rows with `checkRoute` from `e2e/routes.ts`, play-throughs). CI runs every folder of `e2e/` with spec files as its own job, so the new folder needs no workflow change (a `shards` file splits a slow one, see E2E tests); tag one play-through of each new game `@touch` (see E2E tests).

### Add a game

1. Write the component in `src/lib/components/`: a card read aloud gets `class:speaking={r.isReading(key)}` from a `reader` (the shared look and flow, see Card speaking behavior), keys go through `gameKeys` (Common pitfalls: Keyboard in games), its states as the shared classes (`is-empty`, `is-typed`, `is-chosen`, `is-off`, `is-right`, `is-wrong`; Design system: Answer states), each with a row in `e2e/app/states.spec.ts`, a card on the sky `class="glass"` (Design system: Glass cards), the "Správně" / "Zkus to znovu" line `<Feedback kind=...>`; words and settings as props, `onfinish`/`onexit` callbacks, `destroySignal()` for speech and delays, timer start/stop/hide; round logic as a pure function in `src/lib/games/<subject>/` with unit tests.
2. Register it in `games.ts` (name, icon id, description, look, settings, `minWords`) and draw its icon in `icons.ts` (see Icons: disc in the subject colour, flat fills, rim, viewBox 64, text as paths, legible at 88/56/34px; `icons.test.ts` fails without it). Use the shared pieces: `MenuCard` (from the registry), `GameProgress` only for a game played in judged rounds (a `results` list from `judged()`, `current`; a game without rounds, such as Learn, Pexeso or the Pyramid, has no strip, only the timer), `GameDone` at the end, the `timer`, `StoryIntro` and `ReadAloud` for a story intro. Hex colours only in drawings on the allowlist (`tokens.test.ts`). Its page's load returns `play: true`: no motif behind a game (`src/routes/layouts.test.ts` fails on a page that renders a game component or `GameDone` without it).
   - English: add the slug to `ENGLISH_GAMES` and to `ENGLISH_GAME_SLUGS` in `src/params.ts`, and a branch to the component map in `english/[wordSet]/[game=englishGame]/+page.svelte`.
   - Math: add the slug to `MATH_SECTIONS`, a section folder with a `+layout.ts` using `mathSection()` (`src/lib/math-section.ts`), play pages whose loads call `requireGame`, and a builder in `routes.math`.
   - Prvouka: add the slug to `WORLD_GAMES`, a section folder `src/routes/[grade=grade]/world/<game>/` whose `+layout.ts` calls `requireGame(grade, 'world', <game>)` and sets `back`, `subtitle` and `subtitleIcon: gameDef('world', <game>).icon` (like `world/clock`), play pages (`requireVariant` when it has variants) and a builder in `routes.world`.
3. Record it (Accounts): add `'<subject>:<game>'` to `GAME_IDS` (`src/lib/progress/batch.ts`), make a `gameRecorder` during init and call `recordAnswer(item, right, round)` at the first-try judging point with an item key from `src/lib/progress/items.ts` (a new kind of item: a builder there and its pattern in `isItemKey`), and `recordGame(result)` at the end (`recordPractice(item)` for a game without judged rounds). `recording.guard.test.ts` and `src/lib/progress/registry.test.ts` fail until it does.
4. A new scoring mode: add it to `SCORING_MODES` (`src/lib/data/scoring.ts`); the results URL accepts it from there.
5. If it needs content, add the kind to `NEEDS` in `grades.test.ts` and a validator in `src/lib/content/validate.ts`.
6. Enable it in the grades that have it (the order in `games` is the menu order); add e2e route table rows and a play-through in `e2e/<subject>/`, the play-through tagged `@touch`.

### Add a variant

1. Add the slug to the variant list in `games.ts` (`ARITHMETIC_KINDS`, `PYRAMID_KINDS`, `CLOCK_KINDS`; `ArithmeticKind`, `PyrType` and `ClockKind` follow) and to the matching list in `src/params.ts`, and its name to `KIND_NAMES`. A new list needs its own matcher and a `params.test.ts` line.
2. Give it an icon in `KIND_ICONS` (`games.ts`) drawn in `icons.ts` (`icons.test.ts` fails without it); handle it in the round generator and the menu buttons.
3. Enable it per grade in the game's `variants`; a variant not enabled redirects to the grade home (`requireVariant`).

### Add content

1. Words: edit `static/content/grade-<id>/english/words.json`. Every word has a unique `id` (lowercase, hyphens; homonyms get a suffix such as `cold-adj`), `en`, `cz`, `emoji` and British `ipa` (plus `say` when the voice reads the written text wrongly); a word shared with another category or grade is an identical entry. `custom` is not a category id.
2. Run `python scripts/generate-audio.py` (`--dry-run` first), then listen to new files; the content test fails while the manifest is out of date.
3. Cauldron, train and dictionary content: edit the files in `static/content/shared/` (or point a grade at its own file in `grades.ts`).
4. A new unit keeps its emoji (`icon` in `words.json`), shown on the pale subject disc in the light themes: pick one with strong colour, not a white cloud or a pale blue shirt (`PALE` in `tests/unit/content.test.ts`). New words appear in the English motif by themselves (written from the grade's words, `motif-words.ts`); nothing to generate.

## Where to change what

One place for each shared piece; a change there reaches every game, and the tests named check every consumer. Do not copy a shared look or piece into a game.

| What | The one place | Guarded by |
| --- | --- | --- |
| Read-aloud look | `.speaking` in `src/lib/styles/global.css` (components set `class:speaking`) | `tokens.test.ts` (no local copy, no CSS animation on a card that can be read), `e2e/app/motion.spec.ts` (ring in all eight games, night, reduced motion; no entry replayed after a reading) |
| Click-to-speak flow | `reader()` in `src/lib/speech/reader.svelte.ts` | `reader.svelte.test.ts`, `src/lib/components/shared-flows.test.ts` (no reading written out) |
| Game keys (digits, Backspace, Enter) | `gameKeys()` in `src/lib/keys.ts` | `keys.test.ts`, `shared-flows.test.ts` (no `gameKey` or own Enter, Backspace, digit handling) |
| Answer states (empty, typed, chosen, off, right, wrong) | `.is-empty`, `.is-typed`, `.is-chosen`, `.is-off`, `.is-right`, `.is-wrong` in `global.css` (components set the class) | `tokens.test.ts` (no local copy of a look, a count of bindings per component), `e2e/app/states.spec.ts` (every element with a class) |
| Glass cards | `.glass` in `global.css` (components set `class="glass"`, game cards `--glass-border-width`) | `tokens.test.ts` (no local copy), `glass.test.ts` (contrast, fallbacks), `e2e/app/glass.spec.ts` |
| Colours, type, radii, shadows | tokens in `global.css` (`:root`, time-of-day themes), model in `src/lib/styles/theme-tokens.ts` | `tokens.test.ts` (no hex, no `vh`, frame tokens), `glass.test.ts` (contrast), `motif.test.ts` (sky contrast) |
| Layout shell, header, scrolling | `SubjectShell.svelte`, `AppHeader.svelte`, `src/lib/scroll-area.ts`; game pages set `play: true` in their load | `layouts.test.ts`, `e2e/app/header.spec.ts`, `scroll.spec.ts`, `fit.spec.ts` |
| Feedback line ("✓ Správně!", "Zkus to znovu") | `Feedback.svelte` (`kind`: `right`, `wrong`, `info`; a line naming the right answer after a wrong one is `info` with `answer`, in `--success`, never red; the game keeps its text and where it sits) | `tokens.test.ts` (no feedback chip or line in the success/danger colours elsewhere), `glass.test.ts` (info chip contrast) |
| Progress | `GameProgress.svelte` (bar, pills, round, counts; only games played in judged rounds), rules in `src/lib/progress.ts` | `progress.test.ts`, `GameProgress.svelte.test.ts`, `e2e/app/progress.spec.ts`, `expectPills` in `e2e/play.ts` |
| Done screen | `GameDone.svelte`, summaries in `src/lib/data/scoring.ts` | `scoring.test.ts`, done-screen steps in `e2e/math/*.spec.ts`, `e2e/world/clock.spec.ts` |
| Menu and landing cards | `MenuCard.svelte`, `LandingCard.svelte`, `LandingScene.svelte`, `.menu-grid` in `global.css` | `MenuCard.svelte.test.ts`, `e2e/app/grades.spec.ts`, `fit.spec.ts` |
| Stars (done screen, menu cards) | `Stars.svelte` | `MenuCard.svelte.test.ts`, `e2e/english/flows.spec.ts` (done screen), `e2e/app/accounts.spec.ts` (cards) |
| Progress shown to the child (stars, words known, "Můj pokrok") | `src/lib/progress/summary.ts` (pure), `account.shown` and `src/lib/state/shown-progress.ts` | `summary.test.ts`, `account.svelte.test.ts`, `e2e/app/accounts.spec.ts` |
| Subject motif, waves | `src/lib/motif.ts`, `src/lib/motif-words.ts`, `Waves.svelte` (drawn by `SubjectShell`, or the root layout outside a subject and on error pages) | `motif.test.ts`, `motif-words.test.ts`, `e2e/app/motion.spec.ts` |
| Icons | `src/lib/icons/icons.ts` (drawings), `glyphs.ts`, `Icon.svelte` | `icons.test.ts` |
| Recording games (accounts) | `gameRecorder()` in `src/lib/state/recorder.ts`, item keys in `src/lib/progress/items.ts`, the API only in `src/lib/state/account.svelte.ts` | `recording.guard.test.ts` (every game reports, nobody else calls the API), `account.svelte.test.ts`, `results-queue.test.ts`, `e2e/app/accounts.spec.ts` (request budget) |
| Owl | `src/lib/owl/owl.ts`, its props in `src/lib/owl/props/`, `Owl.svelte`, `OwlGuide.svelte` | `owl.test.ts`, `OwlGuide.svelte.test.ts` |

## Design system

- **Tokens** (`src/lib/styles/global.css`): type scale `--fs-xs` to `--fs-3xl`, `--radius-sm/md/lg/pill`, `--shadow-sm/md/lg`, `--font-display` (Baloo 2), `--font-body` (Nunito); surfaces `--card`, `--card-solid`, `--sunken`, `--border`, `--border-strong`; text `--text`, `--text-light`; semantic `--success*`, `--danger*`, `--warning`, `--accent*`, `--focus`, `--disabled-*`, `--speaking-*`. `--success` and `--danger` are text (4.5:1 on their chips `--correct-bg` / `--wrong-bg`); a right or wrong border or filled tag uses `--success-frame` / `--danger-frame` (3:1 on glass and sky; `tokens.test.ts` fails on a frame drawn with the text colours). In the dark themes a card being read also gets `--speaking-ring`, and hover (`--hover-border`) is a neutral grey, so the two never look alike. The time-of-day themes (`body.morning` ... `body.night`) override them; evening and night share the dark values. Aliases that point at themed tokens (`--correct-bg`, `--subject-*` defaults) are set on `body`, not `:root`, so the themes reach them.
- **Answer states**: one class each in `global.css`; components set the class and keep only their layout and text colours (`tokens.test.ts` fails on a local copy; `e2e/app/states.spec.ts` checks every element with a class):
  - `.is-empty`, a place still to fill: dashed `--border-strong` (Pyramid cells, the Cauldron amount, the Math Learn, Příklady and clock answer places).
  - `.is-typed`, filled in, not checked: solid `--border-strong`, `--card-solid`, `--text` (the same places once written).
  - `.is-chosen`, picked, not confirmed: a `--text-light` frame and a soft glow of `--text` (16%) on the element's own fill, never a subject colour (that reads as right or wrong) and never a hard black or white double ring (too loud) (Quiz's first tap, the selected Pyramid cell, the clock field being written and its chosen buttons, Memory Chain's drop target). `.is-wrong.is-chosen` keeps the red and adds a `--text` ring a gap away.
  - `.is-off`, out of play after an answer: the element's own look at opacity .5, quieter than a live one in every theme; on the element only, never on glass or its ancestor (Quiz options not chosen, the True/False button not pressed). Controls off before any answer (NumPad keys, spoons, `.btn:disabled`) keep their own.
  - `.is-right`, `.is-wrong`, an answered card, option, cell or field: `--success-frame` / `--danger-frame` and `--correct-bg` / `--wrong-bg`. Frames alone (a task card's border, the progress strip) stay with the component.
  - Right and wrong come after the others in `global.css` and win where both apply; `.speaking` wins over all.
- **No hex colours in components**: `src/lib/styles/tokens.test.ts` fails on a hex value in a `.svelte` file outside the illustration allowlist (`ILLUSTRATIONS`: cauldron, clock faces, owl, `OwlGuide`, `Medal`, sky, train, confetti, waves; `ILLUSTRATION_DIRS`: `src/lib/owl/props/`). Use a token; only drawings go on the list.
- **Icons** (`src/lib/icons/icons.ts`, drawn by `Icon.svelte`): every subject, game and variant has an icon id (`ICON_IDS`; `MenuLook.icon` in `games.ts`, `SubjectDef.icon`, `KIND_ICONS` for variants); English units and the custom selection keep their emoji, shown in the same round disc (`--subject-icon-bg`). Style: a round disc (viewBox 64) in the subject's `ICON_BG` colour (dark themes: lighter `--icon-bg-<subject>`, `--icon-veil`, `--icon-veil-loud` for an icon marked `loud` such as True/False), flat fills, a thin `--icon-rim`, no gradients or filters, any text as paths (`glyphs.ts`, made with `scripts/text-paths.py` from Baloo 2), dark inks only from `ICON_INKS` (`themed()` turns them into `--icon-ink-*` tokens, lighter in the dark themes, so a mic stand or a pot does not vanish on a dark disc; the owl's props use the same tokens), ids prefixed with the `uid` the body gets (`$props.id()`). It must read at 88px (hub card), 56 to 76px (menu discs) and 34px (hub chips), 26 and 18px in the header. `src/lib/icons/icons.test.ts` fails on a game, subject or variant without an icon, an icon of another subject, a shared icon, `<text>`, unprefixed ids or a dark ink without its token; `MenuCard.svelte.test.ts` renders every registry entry.
- **Owl guide** (`OwlGuide.svelte`, data in `src/lib/owl/owl.ts`): the landing owl rigged, each part its own group turning around its joint (`owl-body`, `owl-feet`, `owl-wing-l/r` with an inner `owl-wing-move`, `owl-head`, `owl-tufts`, `owl-eye-l/r` with `owl-pupil` and `owl-lid`, `owl-beak`), so CSS alone can move a part. A `Pose` is data (eyes `open`/`smile`/`half`, wings by `WING_ANGLES`, mouth, blush, gaze, animations). Props are small SVG components in `src/lib/owl/props/` (`<svelte:options namespace="svg" />`), drawn in owl units around their slot's anchor (0, 0); `SLOTS` gives each slot an anchor and a layer (`behind` the body, `hand` under the wings, `front`). `OWL_SUBJECTS` (one per subject: menus) and `OWL_REACTIONS` (gold, silver, bronze: the done screen, by `medalReaction()`) pair a pose with props. A new prop: one file and an entry in the subject's list; a new pose: values in the outfit; a new animation: an `OwlAnimation` name, a `.anim-<name>` rule with keyframes that end where they start (reduced motion ends them at once, so the pose never depends on motion). Used on the subject menus (beside the grid at 1100px and wider, 120px above it on phones, so the bubble's words are 12px or larger), `GameDone` (standing on `Medal`) and the 404 page; an empty grade has only the landing owl. Tests: `src/lib/owl/owl.test.ts` (every subject has props, reactions), `OwlGuide.svelte.test.ts` (rig groups, slots, layers).
- **Subject motif** (`src/lib/motif.ts`, drawn by `SubjectShell`): a fixed, `pointer-events: none` pattern behind the content of menus only: a page whose load returns `play: true` (every game page, math and clock play pages, the English results) passes `motif={false}` from `SubjectLayout` and shows the plain sky, so nothing moves behind a task. Math and Prvouka scatter their shapes on a 1200px tile (`drawnMotif`: seeded, at the old density of 10 and 9 shapes per 400px square, no two within 24px, also across the edges), so the repeat is far apart and reads as no grid. English writes every word of the shown grade's lessons (`motifWords` from the English `+layout.ts`, so a new word in `words.json` appears by itself; the tile is then laid out anew, the same word list always giving the same picture) as SVG text in Baloo 2 700, 18 to 22px, turned 4 to 16 degrees either way, on one large tile (`src/lib/motif-words.ts`: `layoutWords` places them pseudo-randomly, seeded by the grade, so every visit shows the same picture; the tile is 1200px to 1400px (not a divisor of 1280, so the gutters differ), never denser than the old 12 words per 400px tile, and past what 1400px holds a seeded choice of the words; no two words within 16px of each other, also across the edges; a word crossing an edge is drawn on both sides, `tileCopies`); with no words yet (the shell while English loads) the tile is empty. Every motif drifts one tile diagonally at `MOTIF_SPEED` (a 400px tile in 90s, about 4.4px a second; `driftSeconds(tile)` sets `--motif-drift`, `--motif-tile` the step), smooth and linear (a transform on its own layer, so it loops seamlessly and never repaints; steps read as jumps; reduced motion ends it at once on the same picture), filled and outlined (`--motif-stroke`, one thin 0.75px outline for every subject, so letters and digits stay readable) with `--subject-motif` at `--motif-opacity` (8% light, 7% dark; behind a glass card it shows as soft smudges): English the grade's words, Math digits and + − = (`MOTIF_GLYPHS` in `glyphs.ts`), Prvouka leaves and flowers. `src/lib/motif.test.ts` fails on a subject without a pattern or tokens, on a drift that is not one tile or not at the same speed for every tile size, faster than 5px a second or not linear, and when text over the open sky and the pattern, muted text included, drops below 4.5:1 in any theme, or muted text is the body text colour under another name. It also checks accent ink straight on the sky over the motif (4:1, large bold text) and body text at the foot of the sky over motif and waves (4.5:1): only body text sits there (the clock's labels), muted and accent text stay on cards or above the waves. The tests read every colour from `global.css` (`src/lib/styles/theme-tokens.ts`). `src/lib/motif-words.test.ts` lays out every grade's real words: all of them once and nothing else, no overlap (with the gap, across edges), no denser than before, the same on every visit and in any content order, seamless copies; `e2e/app/motion.spec.ts` checks the drawn English motif per grade (its words exactly, Baloo 2, no overlap as measured in the browser) and the drift's duration per tile.
- **Waves** (`Waves.svelte`): four translucent layers at the foot of the sky, no blur, alpha .12, .2, .32 and .5 back to front (`--wave-1` to `--wave-4` per theme, colours chosen so the stacked bands look as they did with one opacity), so the motif behind them fades out layer by layer. Inside a subject `SubjectShell` draws them over its motif (`<Waves over="motif" />`, z-index -1, after the motif; content stays above); the root layout draws them outside subjects and on error pages (an error renders without the subject's shell). `motif.test.ts` checks the stepping, `e2e/app/motion.spec.ts` the order and one set per page.
- **Glass cards**: card surfaces on the sky (`MenuCard`, `LandingCard`, `GameDone`, `StoryIntro`, `SettingsPanel`, `GameProgress`, `PageSkeleton`, the 404 card and the game cards of Quiz, True/False, Speech, Learn and the clock prompt, the custom picker's rows, the empty grade) are frosted glass, one class: `class="glass"` on the card (`.glass` in `global.css`: `background: var(--glass-fill)`, a top sheen over `--glass-tint`; `border: var(--glass-border-width) solid var(--glass-border)`; `box-shadow: var(--glass-shadow)`; `backdrop-filter: var(--glass-blur)`). The component keeps only its layout and states; game cards set `--glass-border-width: 3px` for their state frames, the progress strip 2px (not inherited, default 1px). It has one class's weight, so the component's own rules (a joined card's top edge, hover) and the shared states win over it. The glass is see-through enough that the motif shows as soft smudges (`--glass-tint` alpha .36 light, .35 afternoon, .36 dark; the inks are set so the contrast test passes at that alpha, never by making the glass opaque); `--glass-blur` is 6px and saturate: enough to blur, light enough that the motif behind shows as smudges. Each theme sets the tokens (`:root`, `body.afternoon`, the shared dark block). Without backdrop-filter or with `prefers-reduced-transparency: reduce` they fall back to the opaque `--card`, `--border`, `--shadow-md`. Small controls (option buttons, keypad keys, chips) and the theme menu stay opaque: blur only card-level elements. `tokens.test.ts` fails on a component that writes `--glass-fill`, `--glass-blur`, `--glass-shadow` or `backdrop-filter` itself (the sticky header keeps its own blur). Write `backdrop-filter` alone: the build's minifier keeps only the `-webkit-` line when both are written, and Chrome then blurs nothing. A blur does not reach through an ancestor with filter, opacity below 1, mask, clip-path, `will-change` of those or its own backdrop-filter. Tests: `src/lib/styles/glass.test.ts` (on glass over every sky stop, bare and under the waves, with each subject's motif and the top sheen where text sits: text, muted text, `--subject-ink`, `--success` and `--danger` 4.5:1, `--word-primary` 3:1 as large text; the fallbacks; no `-webkit-backdrop-filter` line), `e2e/app/glass.spec.ts`. Game cards show `:hover` only on hover devices: a tap leaves `:hover` on a touch screen.
- **Primary-language words**: `--word-primary` (#b23c0c, #fdba74 in the dark themes) in Learn, Pexeso, Quiz, True/False, Chain and Speech.
- **Child-facing wording** says "Ťukni" (tap), not "Klikni".
- **Fonts** are self-hosted (`static/fonts/`, OFL licences beside them, preloaded in `app.html`); e2e fails on any request to Google Fonts.
- **Focus**: one global `:focus-visible` ring (`--focus`); do not remove outlines.
- **Buttons**: `.btn` plus `.btn-primary` (subject accent fill, white text), `.btn-secondary` (white pill with border) or `.btn-quiet`; sizes `.btn-sm` (44px), default (48px), `.btn-lg` (56px), `.btn-block`; a pressed ledge, hover lift only on hover devices, disabled from the disabled tokens. Child-facing controls are at least 48px high, others at least 44px.
- **Subject accents**: `[data-subject='english'|'math'|'world']` sets `--subject-accent` (fills with white text: English #2563eb, Math #c2410c, Prvouka #15803d, each 5:1 or more), `--subject-ink` (accent text: 4.5:1 or more on glass cards over any sky in every theme, menus with their motif and games without, `glass.test.ts`; large bold text on its tint, 3:1; directly on the morning sky only as large bold text, 4:1 or more), `--subject-tint` (tiles, chips) `--subject-ring` (a 2px ring in the ink around a tinted tile such as a given pyramid cell, the same in every theme, 3:1 or more on every sky: a tint alone vanishes into the light skies; `glass.test.ts`), `--subject-icon-bg` (the icon disc colour, also behind a unit's emoji) and `--subject-motif` (the pattern colour, light and dark). Primary buttons, toggles, the menu cards' accent line, intros and the done screen use them; outside a subject they fall back to the violet accent.
- **One of each**: `MenuCard` for every menu card (calm white card, the game's `icon` disc or an `emoji` tile, a short accent line at the bottom, optional eyebrow; only English Learn is `wide`/`large`; a lone last card is centred by `.menu-grid`), `StoryIntro` for the story games' intros (Cauldron, Train, Příklady; takes the game's `icon`), `GameProgress` for every game's progress but Memory Chain's two steps (below), `GameDone` for every end screen (the owl on a drawn medal, reacting to it; title, always three drawn stars (`Stars`), the ones not earned empty in the disabled colours; score chip, text; confetti for gold, under the header; it scrolls itself into view, as under a solved pyramid; the medal emoji stays for screen readers; `scoreSummary()` / `resultSummary()` in `scoring.ts` build its `summary`), `LandingCard` on the grade hub (with the subject's game icons) and the grade picker (the grade's number in a disc). Settings panels sit under the cards so opening them never pushes the games down.
- **Game progress** (`GameProgress.svelte`, rules in `src/lib/progress.ts`): a rounded pill per round, no numbers or icons, only in games played in judged rounds: Learn, Pexeso and the Pyramid have no strip (pills per card, pair or cell confused the children; the timer stays), and `GameProgress.svelte.test.ts` fails on a component that renders it without `judged(results, ...)` or on those three. Each game keeps `results: RoundResult[]` (`right` or `wrong`; `judged(results, round, r)` keeps the first answer only) and derives its score from it (the count of `right`), so pills and score cannot differ; and passes `current` (the round played). Right is light green (`--progress-right`), wrong darker red with fine stripes (`--progress-wrong`, `--progress-wrong-stripe`: a texture for colour-blind children), the current round a taller pill outlined in `--text` (in any state: a round judged wrong and still played keeps its stripes with a ring in `--text` around it) (never a subject colour, which reads as right or wrong, nor the read-aloud violet), rounds to come `--progress-future`. Up to 12 in a row, more in balanced rows (20: 10 + 10). `attached` makes it the top of the card under it (Quiz, True/False, Speech, the task cards of Math Learn and Příklady; that card gets `.joined`), with a thin divider; its frame follows the card through props, `frame` (`right`, `wrong`) and `speaking` (from the game's reader), never the card's class names, and read aloud it takes the whole speaking look (`GameProgress.svelte.test.ts`). One `role="progressbar"` with `aria-valuetext` ("Otázka 6 z 10, správně 4, špatně 1"); pills are `aria-hidden` with `data-state` (and `data-current`) for e2e (`expectRound`, `expectPills` in `e2e/play.ts`; `e2e/app/progress.spec.ts`).

## Conventions

- Czech UI language, English/Czech word content
- **All route segments must be in English** (e.g. `/1/english/unit1/learn`, not `/1/anglictina/unit1/uceni`)
- Svelte 5 runes mode (`$state`, `$derived`, `$effect`, `$props`), no legacy `let`/`export let` or `$:` syntax
- Components use `interface Props` pattern with `$props()`
- CSS is scoped per component, shared styles/animations in `global.css`
- CSS variables defined in `:root` (themed per time of day) in `global.css`, used across all components (see Design system)
- No external CSS framework: hand-written styles with Baloo 2 (headings) + Nunito (body) fonts
- Navigation via `routes` (`src/lib/routes.ts`) in route pages only; never hardcode paths
- Audio file naming: word id, underscore before the language suffix (`pencil-case_en.mp3`)
- **Cards being read aloud must be highlighted**: `class:speaking`, the one look from `global.css`. Consistent across all games.
- **Reduced motion**: with "reduce motion" in the system settings every CSS animation and transition ends at once (`global.css`), and Svelte transitions take their parameters through `motion()` (`src/lib/motion.ts`): `in:fly={motion({ x: 30, duration: 280 })}`. A state must not depend on motion: a card being read keeps its highlight, only its pulse stops. `motion.reduced.test.ts` fails on a transition or `animate:` directive in any `.svelte` file under `src/` without `motion()`.
- **Don't use slideUp/entry animations on game cards** that re-render between questions: it causes unwanted re-animation after speech ends. Use CSS transitions for property changes instead. A card read aloud never has a CSS `animation` (the pulse replaces it and it restarts after the reading); an entry is a Svelte `in:` transition (Card speaking behavior).
- **Same card click-to-speak must be blocked while speaking**, but clicking a different card is allowed (interrupts previous)

## Common pitfalls

- **Never fade an ancestor of glass**: opacity below 1, filter, mask, clip-path or `will-change` of them on any ancestor of a glass card (backdrop-filter) makes that ancestor a backdrop root, and the card blurs nothing (see-through, the motif sharp behind it) until it ends. Animate such containers with transforms only, or fade a card's own content. `e2e/app/glass.spec.ts` steps the page change through its frames (and the skeleton swap) and fails on such an ancestor.

- **Speech + component lifecycle**: speech stops with the component's destroy signal; `onDestroy(cancelSpeech)` is a backstop. Do NOT put `cancelSpeech` in layout effects: it fires on mount and kills speech that child components start in their own effects.
- **Keyboard in games**: a game with a window key handler (`<svelte:window onkeydown>`) binds its root element and calls `gameKeys(e, gameEl, { active, digit, clear, confirm, enterFrom, other })` (`src/lib/keys.ts`), which applies the rules once: `gameKey` first, so a focused header link keeps its keys; `e.preventDefault()` only when it acts on the key, so a focused button inside the game is not clicked as well (Enter would answer and continue at once) and a key it ignores still reaches the focused control. `confirm` is left out while there is nothing to confirm. Enter answers only when nothing in the game is focused (`enterFrom: 'page'`, the default: Příklady, the clock); Math Learn, Pyramid and Train take it from any control in the game (`'game'`), the Cauldron from a spoon or no button (a test). The game keeps only its own keys in `other` (the clock's letters and arrows, Train's arrows). `shared-flows.test.ts` fails on a component calling `gameKey` or comparing keys to Enter, Backspace or digits in a window handler.
- **Speech, delays and timers** (`src/lib/lifecycle.ts`): every game takes `destroySignal()` during init. Speech runs in a reader step (`reader`, see Card speaking behavior), or on `destroyed` in an answer flow (`shared-flows.test.ts`); `playEffect`, `delay` and `after` take `destroyed` or a `sequence` signal derived from it (never a bare `setTimeout`). A card reading stops on `cancelled`; a game flow (answer, then next question) uses `runSteps(destroyed, [...])`, which stops only when the game is left, never on a cancelled or failed phrase or effect, so the game cannot stall on speech.
- **Pexeso card reactivity**: Cards are `$state` objects mutated in-place. Svelte 5 tracks property changes on `$state` objects, so `card.flipped = true` triggers reactivity correctly.
- **Results URLs**: build them with `routes.english.results(grade, wordSet, result, game?)`, never by hand; `resultToParams` / `resultFromParams` / `gameFromParams` are the only format. The results page offers "🔄 Hrát znovu" only for a `scored` game (not Learn) the grade has and the word set can still fill (`isPlayable`).
- **body::before overlay**: `global.css` has a decorative gradient `body::before` with `pointer-events: none`; without it, the overlay blocks all clicks.
- **Custom selection route**: `custom` is a word set like a category id (the validator reserves it); the picker is the static `custom/select`.
