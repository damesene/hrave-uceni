# CLAUDE.md

## Project overview

A vocabulary learning game for children (~7 years old) learning English. Built with SvelteKit 3 + Svelte 5 (runes mode) + TypeScript 6 on Vite 8, Node 26 and pnpm. Outputs a static SPA via `@sveltejs/adapter-static` 4.

Stack notes (SvelteKit 3):
- No `svelte.config.js`: SvelteKit and vite-plugin-svelte options are passed to `sveltekit({...})` in `vite.config.ts`.
- Import app code with `#lib/...` and the file extension (`#lib/state/grade.svelte.js`, `#lib/components/Quiz.svelte`); `$lib` no longer exists (`imports` in `package.json`).
- Page state comes from `$app/state` (`page.params`, `page.url`), never `$app/stores`.
- `tsconfig.json` extends `$app/tsconfig`; `e2e/` and `scripts/` have their own tsconfig.

The app has six English games (Learn, Pexeso, Quiz, True/False, Memory Chain, Speech), five math games (Learn, Pyramids, Cauldron, Train, Příklady) and one Prvouka game (Kolik je hodin?, a clock), the English ones over word categories loaded per grade from `static/content/grade-<id>/english/words.json`. Users can also create a custom word selection from any combination of categories/words.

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
pnpm check:node      # tsc for scripts/ and e2e/
pnpm exec playwright install chromium   # once, before the first e2e run
pnpm verify          # check, check:node, lint, test:unit, test:e2e; CI runs the same in parallel jobs (one e2e job per domain)
pnpm test:e2e e2e/math/   # one domain's e2e tests only

python scripts/generate-audio.py   # Generate TTS audio for all words
```

## Architecture

### Multi-app structure

Every subject lives under a grade (D1): `/[grade=grade]/english`, `/[grade=grade]/math`, `/[grade=grade]/world` (Prvouka, grade 2 only).

- `/` redirects to the stored grade (`storedGrade` in `src/lib/state/grade.svelte.ts`, key `hrave-uceni:grade`), or to the grade picker `/grades` before the first choice or when the stored grade no longer exists
- `/grades` is the only place that changes the stored grade (D11); links and legacy redirects to another grade never do
- `/[grade]` lists the grade's subjects, or "Zatím tu nic není" when it has none (D3), with a badge "🎒 1. třída · změnit" to the picker; `/grades` and `/[grade]` share `LandingScene` and `LandingCard`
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
routes.english.results('1', 'unit5', { correct: 8, total: 10, mode: 'score' })
                                                             // → '/1/english/unit5/results?correct=8&total=10'
routes.english.wordSet('1', CUSTOM_WORD_SET)                 // → '/1/english/custom'
routes.math.pyramid('1', 'mixed')                            // → '/1/math/pyramids/mixed'
routes.world.clock('2', 'analog')                            // → '/2/world/clock/analog'
```

Game components never navigate: they take callbacks (`onfinish(result)`, `onexit()`, `onselect(...)`) and the route page calls `goto(routes...)`. ESLint forbids `$app/navigation`, `$app/state` and `#lib/routes.js` in `src/lib/components/**`.

Static adapter uses `index.html` as the SPA fallback (`ssr: false`, `prerender: false`); adapter options are in `sveltekit({...})` in `vite.config.ts`.

### Layout

Both subject layouts render `SubjectShell` with `AppHeader`, a **sticky header** (fixed height 56px, doesn't scroll):
- Back/Home link (absolute-positioned left); its target is `back` from `load` data (subject layouts set it, sections and pages override it), never computed from the URL
- Centered subject title + the grade name and `subtitle` from `load` data ("1. třída · Unit 1 – Škola")
- Game timer (absolute-positioned right, visible only during games)

With a mouse (`(hover: hover) and (pointer: fine)`) only the content under the header scrolls (`SubjectShell`): the scrollbar starts below the header and never moves it. `keepScrollArea` (`src/lib/scroll-area.ts`, called by both subject layouts) puts the area at the top on a new page and back where it was on back/forward. Touch screens scroll the page as before.

The grade page (`/[grade]`) and the picker (`/grades`) are outside the subject layouts, so they have no sticky header; both use `LandingScene`.

### Data flow

1. `[grade=grade]/english/+layout.ts` checks the grade has English (D6), then loads and validates the words once (`loadContent` from `src/lib/content/load.ts`) → `data.categories`
2. `english/[wordSet]/+layout.ts` resolves the word set: a category (unknown → `error(404)`) or `custom` (nothing left → redirect to the picker). It gives `data.words`, `data.wordSetId`, `subtitle` and `back`; the `[game]` page's `load` sends a word set too small for the game (`minWords`) back to the menu and loads the dictionary for Speech
   - Speech pages load the dictionary, `math/cauldron/play` and `math/train/play` their content, all in `+page.ts`; no component calls `fetch`. Missing or invalid content is an `error(500)` shown by `src/routes/+error.svelte`
3. Components receive `words: Word[]` as props and report the end with `onfinish(result: GameResult)`
4. Results travel in the URL (`?correct=N&total=M&time=S&mode=X`, `src/lib/results.ts`), so a refresh keeps them; the results page's `load` rejects a result no game writes (total 0, more correct than total, unknown mode, bad time) and redirects to the menu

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
- Affects games where it makes sense: Quiz, True/False, Learn, Memory Chain
- When primary is Czech: question/card shows Czech text, answers in English
- When primary is English: question/card shows English text (no emoji icons; use the ❓ placeholder), answers in Czech
- Primary text is displayed large + orange (primary style), secondary text small + dark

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
- `speakText(text, lang, signal?)`: says any text with Web Speech only (no file), for phrases made at run time (the clock's time in words, `spokenTime`); same `SpeakStatus`, `failed` without Web Speech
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

- `timer.start()`: resets and starts (in `onMount` of each game component)
- `timer.stop()`: freezes the time (when the game finishes)
- `timer.hide()`: hides and resets (in `onDestroy` of each game component)
- `timer.seconds`, `timer.visible`, `timer.icon` are reactive; `formatTimer()` gives `MM:SS`, capped at `99:59`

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
- **Pexeso** (`pexeso`): Memory card matching game. Find CZ-EN pairs. Time-based scoring.
- **Quiz** (`quiz`): Multiple choice (4 options). Number of questions from the setting `max-game` (default 10). Respects primary language. English cards show ❓ placeholder until answered, then reveal emoji with flip animation.
- **True/False** (`truefalse`): Shows word + translation (correct or wrong), player decides. Both languages are spoken. Score-based. Number of cards from `max-game` (default 10).
- **Memory Chain** (`chain`): Shows the cards (2 to 6, setting `max-chain`, default 3) in primary language, player must reorder shuffled target-language cards to match. Drag & drop (mouse + touch). Time-based scoring if all correct, score-based if errors.
- **Speech** (`speech`): The player says the English word into the microphone; the answer is matched against the dictionary (homophones by equal IPA, digits as number words). Needs a secure context (https or localhost) for the microphone.

Math (variants per grade in `grades.ts`, limits from the math settings):

- **Learn** (`math/learn/[type]`): addition or subtraction with dots.
- **Pyramids** (`math/pyramids/[type]`): fill the number pyramid (addition, subtraction, mixed).
- **Cauldron** (`math/cauldron/play`): how many ingredients are missing for the recipe.
- **Train** (`math/train/play`): subtraction with wagons.
- **Příklady** (`math/problems/play`, grade 2; docs/plans/math-problems.md): the problem only (`47 + 28 = ?`), the child types the result; settings smallest and largest number, largest result, operations (sčítání, odčítání, obojí), count. A wrong answer stays red with "Zkus to znovu" until changed (✓ off until then), the round goes on until right, only first tries score.

Prvouka (grade 2; docs/plans/clock.md):

- **Kolik je hodin?** (`world/clock/[type]`, `digital` or `analog`): settings `clock-direction` (`to-clock`: the time in words, the child sets the clock; `to-words`: the child reads the clock and types the numbers into "__ hodin __ minut", digital also picks the part of the day; `mixed`: each round drawn at random), `clock-precision` (60, 30, 15, 5 minutes: which times the rounds ask), `clock-count`, `clock-hour-follows` ("Hodinová ručička se posouvá s minutovou", boolean, default on: the hour hand moves on with the minutes like a real clock; off, it points exactly at the hour's numeral, on every dial, settable or shown, handle included) and `clock-wording` ("Zápis času": `minutes`, "hodiny a minuty"; `quarters`, "čtvrt, půl, tři čtvrtě", default). With `quarters` a time on a quarter is said the school way and any other keeps hours and minutes, at every precision (`schoolForm`, `schoolHour`, `SCHOOL_FORM_INFO`): "5 hodin", "čtvrt na 8", "půl 8", "tři čtvrtě na 8" (the next hour, 12 → 1; digits on screen, `spokenTime` says "čtvrt na osm", "půl osmé"); the part of the day follows the time itself ("tři čtvrtě na 5 v noci" is 4:45). to-words on such a time asks a form from four buttons (celá, čtvrt na, půl, tři čtvrtě na; keys C, T, P, H) and the hour said, no minutes (`schoolMistakes`: the form, the hour, the part of the day). Digital asks every time 0:00 to 23:55 on the precision's grid and names the part of the day after the words (hours in words 1 to 12): ráno 🐓 5 to 8, dopoledne 🎒 9 to 11, odpoledne 🛝 12 to 17, večer 🌙 18 to 21, v noci 😴 22 to 4 (`dayPart`, `DAY_PART_INFO`; "12 hodin v noci" is 0:00); to-words digital picks it from five buttons (keys R, D, O, V, N). Analog asks hours 1 to 12, without a part of the day. The words at the top are read aloud on tap (`speakText`, never the icon). The analog clock is set with two handles outside the face (`ClockDial`: hour on the inner ring, minute on the outer, dragged with pointer events, one pointer at a time: `dial-drag.ts`), the +/- buttons (`ClockHand`, beside the clock on wide screens) or the arrow keys; the hour snaps to the hour whose drawn hand is nearest (`snapHour(angle, minutes, follows)`; pointing at a numeral gives that hour in both modes), the minute hand always moves by 5 minutes, whatever the precision. A wrong answer never shows or says the right one: "Zkus to znovu", the child's answer stays and its wrong parts (hours, minutes, part of the day, school form, or the hand) turn red until changed; the round goes on until right, and only first tries score (`GameDone`).

### Card speaking behavior

**All cards that are being read aloud must be visually highlighted**: purple border + background (#F5F3FF) with pulsing box-shadow (speakPulse animation or transition). This is consistent across all game modes.

Rules for card click-to-speak:
- **Same card**: cannot be clicked again while speaking (prevents interrupting its own speech)
- **Different card**: clicking a different card interrupts the previous speech and starts new one
- **During answer evaluation** (Quiz, TrueFalse): card is not clickable (`locked` flag)
- Each game tracks which card is speaking: Learn uses `speakingIdx`, Pexeso uses `speakingCardId`, Quiz/TrueFalse use `speaking` boolean, MemoryChain uses `speakingKey`
- Reading a card is a `sequence` (`src/lib/lifecycle.ts`): starting a new reading aborts the older one, so stale chains never override current state

### State in components

Components use Svelte 5 runes (`$state`, `$derived`, `$effect`). Key patterns:

- **Init**: every game starts once, synchronously, from its props when it is created (no `$effect` that restarts it). A new word set or variant remounts it: the `[wordSet]` layout (by word set), the `[game]` page (by game) and the Math Learn, Pyramid and clock pages wrap it in `{#key}`; Cauldron, Train and Příklady have no `{#key}` (their pages take no params; Cauldron and Train get their content from a page load).
- **Round generators** are pure functions with an injected `random` in `src/lib/games/english/` (`pickRound`, `quizOptions`, `trueFalseCards`, `pexesoBoard`, speech matching) `src/lib/games/math/` (pyramid, arithmetic, cauldron, train, stories, problems) and `src/lib/games/world/clock.ts` (clock rounds, Czech time words, answers, dial angles and snapping); deterministic helpers sit next to them (dots geometry, train texts and wagon rows, cauldron colours). A round never holds two words with the same English or Czech text; a True/False decoy is never a valid translation. Components only render and run the flow.

- **Quiz**: Question advancement is imperative (`advanceToNext()` after the answer flow), not reactive. An option is previewed on the first click and confirmed on the second; the preselection resets after 10 s.
- **Pexeso**: Card state is mutated directly on `$state` objects. `locked` flag prevents clicks during match evaluation.
- **Learn**: a `sequence` aborts the older reading when the user clicks a different card mid-speech.
- **TrueFalse**: `locked` flag blocks all interaction during answer evaluation. A `sequence` cancels pending readings; the answer flow runs with `runSteps` on the destroy signal.
- **MemoryChain**: `speakingKey` tracks which card is speaking across all phases (memorize/sort/done).

### Words data

Content lives in `static/content/` (`grade-1/english/words.json`, `shared/cauldron.json`, `shared/train-incidents.json`, `shared/dictionary.json`; paths in the grade config, read with `gradeContent()`), fetched at runtime and editable after the build. Types are in `src/lib/content/types.ts`, validators in `src/lib/content/validate.ts`; `tests/unit/content.test.ts` runs the same validators on the real files.

Word schema: `{ id: string, en: string, cz: string, emoji: string, ipa: string, say?: { en?: string, cs?: string } }`. `say` is what the voice reads when it differs from the written text (`"puzzle"` is read `{ "cs": "pucle" }`); the audio files, the manifest and the Web Speech fallback use it (`spokenText` in `src/lib/audio/keys.ts`). `ipa` is British (the en-GB voice; `əʊ`, `e`, `eə`, no `r` after a vowel) in every file, the dictionary included: the Speech game matches homophones by equal IPA. `id` is mandatory and is the word's identity in every grade and category (games compare and key by `id`, never by `en`): lowercase letters, digits and hyphens (`pencil-case`); homonyms get a suffix (`cold-adj`).
Category schema: `{ id: string, name: string, icon: string, words: Word[] }`

The `id` field is used in URLs; keep it URL-safe (lowercase, no spaces).

### E2E tests

Playwright specs live in one folder per domain: `e2e/english/`, `e2e/math/`, `e2e/world/` (a subject each) and `e2e/app/` (grades, landing smoke test, legacy URLs, not-found and broken content, stored state, theme, scroll). Helpers stay in `e2e/` (`fixtures.ts`, `fakes.ts`, `play.ts`, `data.ts`, `routes.ts`); a spec left in `e2e/` itself fails CI. CI (`.github/workflows/verify.yml`) runs one e2e job per folder with spec files; a folder too slow for one runner gets a file `shards` holding N and runs as N jobs (`e2e/world/shards`). The e2e jobs run in Playwright's Docker image of the lockfile's version (Chromium and its libraries included). The required check is the final `verify` job. Production deploys only after it: on a push to main the `deploy` job calls the Cloudflare Pages deploy hook (secret `CLOUDFLARE_DEPLOY_HOOK`); Cloudflare's own automatic deploys of main are off.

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
5. Routes, menus, the picker, settings keys and the selection key follow from the config. Add e2e route table rows and play-throughs for the grade, each in its subject's folder (`e2e/<subject>/`).

### Add a subject

1. Add its id to `SubjectId` (`src/lib/curriculum/types.ts`), an entry to `SUBJECTS` and its game registry in `src/lib/curriculum/games.ts`.
2. Add its settings to `SUBJECT_SETTINGS` (`src/lib/curriculum/settings.ts`), its grade entry type to `GradeSubject` (`grades.ts`), and its entries in the per-subject maps: `SubjectTypes` and `REGISTRY` (`src/lib/curriculum/index.ts`, plus a `gradeContent` overload), `REGISTRIES` and `NEEDS` (`grades.test.ts`), `subjectHome` (`src/lib/routes.ts`). Type checking fails until each map has it.
3. Create `src/routes/[grade=grade]/<subject>/`: `+layout.ts` (`requireSubject`, `back`, `subtitle`), `+layout.svelte` (`SubjectShell`, `{#key data.grade}` around the children), the menu `+page.svelte`, game pages, and param matchers if its URLs take values.
4. Add its URLs to `routes`; enable it in the grades that have it; add its e2e tests in a new folder `e2e/<subject>/` (route table rows with `checkRoute` from `e2e/routes.ts`, play-throughs). CI runs every folder of `e2e/` with spec files as its own job, so the new folder needs no workflow change (a `shards` file splits a slow one, see E2E tests); tag one play-through of each new game `@touch` (see E2E tests).

### Add a game

1. Write the component in `src/lib/components/`: words and settings as props, `onfinish`/`onexit` callbacks, `destroySignal()` for speech and delays, timer start/stop/hide; round logic as a pure function in `src/lib/games/<subject>/` with unit tests.
2. Register it in `games.ts` (name, icon, description, look, settings, `minWords`).
   - English: add the slug to `ENGLISH_GAMES` and to `ENGLISH_GAME_SLUGS` in `src/params.ts`, and a branch to the component map in `english/[wordSet]/[game=englishGame]/+page.svelte`.
   - Math: add the slug to `MATH_SECTIONS`, a section folder with a `+layout.ts` using `mathSection()` (`src/lib/math-section.ts`), play pages whose loads call `requireGame`, and a builder in `routes.math`.
   - Prvouka: add the slug to `WORLD_GAMES`, a section folder `src/routes/[grade=grade]/world/<game>/` whose `+layout.ts` calls `requireGame(grade, 'world', <game>)` and sets `back` and `subtitle` (like `world/clock`), play pages (`requireVariant` when it has variants) and a builder in `routes.world`.
3. A new scoring mode: add it to `SCORING_MODES` (`src/lib/data/scoring.ts`); the results URL accepts it from there.
4. If it needs content, add the kind to `NEEDS` in `grades.test.ts` and a validator in `src/lib/content/validate.ts`.
5. Enable it in the grades that have it (the order in `games` is the menu order); add e2e route table rows and a play-through in `e2e/<subject>/`, the play-through tagged `@touch`.

### Add a variant

1. Add the slug to the variant list in `games.ts` (`ARITHMETIC_KINDS`, `PYRAMID_KINDS`, `CLOCK_KINDS`; `ArithmeticKind`, `PyrType` and `ClockKind` follow) and to the matching list in `src/params.ts`, and its name to `KIND_NAMES`. A new list needs its own matcher and a `params.test.ts` line.
2. Handle it in the round generator and the menu buttons.
3. Enable it per grade in the game's `variants`; a variant not enabled redirects to the grade home (`requireVariant`).

### Add content

1. Words: edit `static/content/grade-<id>/english/words.json`. Every word has a unique `id` (lowercase, hyphens; homonyms get a suffix such as `cold-adj`), `en`, `cz`, `emoji` and British `ipa` (plus `say` when the voice reads the written text wrongly); a word shared with another category or grade is an identical entry. `custom` is not a category id.
2. Run `python scripts/generate-audio.py` (`--dry-run` first), then listen to new files; the content test fails while the manifest is out of date.
3. Cauldron, train and dictionary content: edit the files in `static/content/shared/` (or point a grade at its own file in `grades.ts`).

## Conventions

- Czech UI language, English/Czech word content
- **All route segments must be in English** (e.g. `/1/english/unit1/learn`, not `/1/anglictina/unit1/uceni`)
- Svelte 5 runes mode (`$state`, `$derived`, `$effect`, `$props`), no legacy `let`/`export let` or `$:` syntax
- Components use `interface Props` pattern with `$props()`
- CSS is scoped per component, shared styles/animations in `global.css`
- CSS variables defined in `:root` in `global.css`, used across all components
- No external CSS framework: hand-written styles with Baloo 2 (headings) + Nunito (body) fonts
- Navigation via `routes` (`src/lib/routes.ts`) in route pages only; never hardcode paths
- Audio file naming: word id, underscore before the language suffix (`pencil-case_en.mp3`)
- **Cards being read aloud must be highlighted** (purple border + background + pulse/transition). Consistent across all games.
- **Reduced motion**: with "reduce motion" in the system settings every CSS animation and transition ends at once (`global.css`), and Svelte transitions take their parameters through `motion()` (`src/lib/motion.ts`): `in:fly={motion({ x: 30, duration: 280 })}`. A state must not depend on motion: a card being read keeps its highlight, only its pulse stops. `motion.reduced.test.ts` fails on a transition or `animate:` directive in any `.svelte` file under `src/` without `motion()`.
- **Don't use slideUp/entry animations on game cards** that re-render between questions: it causes unwanted re-animation after speech ends. Use CSS transitions for property changes instead.
- **Same card click-to-speak must be blocked while speaking**, but clicking a different card is allowed (interrupts previous)

## Common pitfalls

- **Speech + component lifecycle**: speech stops with the component's destroy signal; `onDestroy(cancelSpeech)` is a backstop. Do NOT put `cancelSpeech` in layout effects: it fires on mount and kills speech that child components start in their own effects.
- **Keyboard in games**: a game with a window key handler (`<svelte:window onkeydown>`) binds its root element and starts with `if (!gameKey(e, gameEl)) return;` (`src/lib/utils.ts`), so a focused header link keeps its keys. It calls `e.preventDefault()` only when it acts on the key, so a focused button inside the game is not clicked as well (Enter would answer and continue at once) and a key it ignores still reaches the focused control. Enter answers only when nothing in the game is focused (the target is the body): a focused button (a digit, +, a choice) keeps its Enter (the clock does this).
- **Speech, delays and timers** (`src/lib/lifecycle.ts`): every game takes `destroySignal()` during init and passes it (or a `sequence` signal derived from it) to `speakWord`, `playEffect`, `delay` and `after` (never a bare `setTimeout`). A card reading stops on `cancelled`; a game flow (answer, then next question) uses `runSteps(destroyed, [...])`, which stops only when the game is left, never on a cancelled or failed phrase or effect, so the game cannot stall on speech.
- **Pexeso card reactivity**: Cards are `$state` objects mutated in-place. Svelte 5 tracks property changes on `$state` objects, so `card.flipped = true` triggers reactivity correctly.
- **Results URLs**: build them with `routes.english.results(grade, wordSet, result)`, never by hand; `resultToParams` / `resultFromParams` are the only format.
- **body::before overlay**: `global.css` has a decorative gradient `body::before` with `pointer-events: none`; without it, the overlay blocks all clicks.
- **Custom selection route**: `custom` is a word set like a category id (the validator reserves it); the picker is the static `custom/select`.
