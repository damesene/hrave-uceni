# CLAUDE.md

## Project overview

A vocabulary learning game for children (~7 years old) learning English. Built with SvelteKit 3 + Svelte 5 (runes mode) + TypeScript 6 on Vite 8, Node 26 and pnpm. Outputs a static SPA via `@sveltejs/adapter-static` 4.

Stack notes (SvelteKit 3):
- No `svelte.config.js`: SvelteKit and vite-plugin-svelte options are passed to `sveltekit({...})` in `vite.config.ts`.
- Import app code with `#lib/...` and the file extension (`#lib/stores/game.js`, `#lib/components/Quiz.svelte`); `$lib` no longer exists (`imports` in `package.json`).
- Page state comes from `$app/state` (`page.params`, `page.url`), never `$app/stores`.
- `tsconfig.json` extends `$app/tsconfig`; `e2e/` and `scripts/` have their own tsconfig.

The app has five game modes (Learn, Pexeso, Quiz, True/False, Memory Chain) across multiple word categories loaded from `static/content/grade-1/english/words.json`. Users can also create a custom word selection from any combination of categories/words.

## Commands

```bash
pnpm dev             # Dev server at localhost:5173
pnpm build           # Static build → build/
pnpm preview         # Preview production build
pnpm check           # Type checking (svelte-check)
pnpm lint            # Prettier check + ESLint (no warnings allowed)
pnpm format          # Prettier write
pnpm test:unit       # Vitest
pnpm test:e2e        # Playwright: builds, serves build/ on E2E_PORT (default 4317)
pnpm check:node      # tsc for scripts/ and e2e/
pnpm verify          # check, check:node, lint, test:unit, test:e2e; also run in CI

python scripts/generate-audio.py   # Generate TTS audio for all words
```

## Architecture

### Multi-app structure

The project is designed to host multiple independent apps under one SvelteKit instance:

- `/` — root landing page with app cards (links to sub-apps)
- `/english/` — vocabulary game (this app)
- Future apps can be added as sibling routes (e.g. `/math/`)

Each app has its own layout in `src/routes/[appName]/+layout.svelte`. The root layout (`src/routes/+layout.svelte`) is generic — only loads global CSS.

### Routing

**All routes must be in English.** UI text stays Czech, but URL segments are English.

No `paths.base` is configured. Routes are explicit filesystem paths under `src/routes/english/`.

Route patterns:
- `/english/[wordSet]` game menu, `/english/[wordSet]/[game=englishGame]` one page for every game (component map), `/english/[wordSet]/results`; a word set is a category id or `custom` (the last custom selection)
- `/english/custom/select`: the custom word picker (D5)
- `/english/custom/latest/*`: old URLs, redirected to `/english/custom/*` by `legacyTarget()` (`src/lib/legacy.ts`)

Game modes: `learn`, `pexeso`, `quiz`, `truefalse`, `chain`, `speech`. Math: `/math/learn/[type=arithmeticKind]`, `/math/pyramids/[type=pyramidKind]`, `/math/cauldron/play`, `/math/train/play`. The matchers are in `src/params.ts` (Node loads it alone during the build, so it repeats the registry lists; `src/params.test.ts` keeps them equal). An unknown category, game or type is the 404 page (`src/routes/+error.svelte`).

An unknown word set is a 404; `custom` with nothing left to play redirects to the picker.

URLs come from `routes` in `src/lib/routes.ts`, built with `resolve()` from route ids (type-checked; `svelte/no-navigation-without-resolve` is an error). Every builder takes the grade (`GRADE`, only `'1'` until Phase 2):

```typescript
routes.english.home(GRADE)                                  // → '/english'
routes.english.wordSet(GRADE, 'unit5')                       // → '/english/unit5'
routes.english.game(GRADE, 'unit5', 'quiz')                  // → '/english/unit5/quiz'
routes.english.results(GRADE, 'unit5', { correct: 8, total: 10, mode: 'score' })
                                                             // → '/english/unit5/results?correct=8&total=10'
routes.english.wordSet(GRADE, CUSTOM_WORD_SET)               // → '/english/custom'
routes.math.pyramid(GRADE, 'mixed')                          // → '/math/pyramids/mixed'
```

Game components never navigate: they take callbacks (`onfinish(result)`, `onexit()`, `onselect(...)`) and the route page calls `goto(routes...)`. ESLint forbids `$app/navigation`, `$app/state` and `#lib/routes.js` in `src/lib/components/**`.

Static adapter uses `index.html` as the SPA fallback (`ssr: false`, `prerender: false`); adapter options are in `sveltekit({...})` in `vite.config.ts`.

### Layout

Both subject layouts render `SubjectShell` with `AppHeader`, a **sticky header** (fixed height 56px, doesn't scroll):
- Back/Home link (absolute-positioned left); its target is `back` from `load` data (subject layouts set it, sections and pages override it), never computed from the URL
- Centered subject title + `subtitle` from `load` data (category or section; empty keeps the height)
- Game timer (absolute-positioned right, visible only during games)

The home page (`/`) has its own layout without the sticky header.

### Data flow

1. `english/+layout.ts` loads and validates the words once (`loadContent` from `src/lib/content/load.ts`) → `data.categories`
2. `english/[wordSet]/+layout.ts` resolves the word set: a category (unknown → `error(404)`) or `custom` (nothing left → redirect to the picker). It gives `data.words`, `data.wordSetId`, `subtitle` and `back`; the `[game]` page's `load` sends a word set too small for the game (`minWords`) back to the menu and loads the dictionary for Speech
   - Speech pages load the dictionary, `math/cauldron/play` and `math/train/play` their content, all in `+page.ts`; no component calls `fetch`. Missing or invalid content is an `error(500)` shown by `src/routes/+error.svelte`
3. Components receive `words: Word[]` as props and report the end with `onfinish(result: GameResult)`
4. Results travel in the URL (`?correct=N&total=M&time=S&mode=X`, `src/lib/results.ts`), so a refresh keeps them; the results page's `load` rejects a result no game writes (total 0, more correct than total, unknown mode, bad time) and redirects to the menu

### Custom word selection

- Picker at `/english/custom/select` lets users select words from any category (includes "select all")
- Selection is a list of word ids: `selection` in `src/lib/state/selection.ts` (persisted as `hrave-uceni:custom-words`); `selectedWords(ids, categories)` looks them up, once each, skipping ids that no longer exist
- `/english/custom` is the menu of the last selection; its games get the selected words as `data.words` from `[wordSet]/+layout.ts`
- Picker pre-selects previously chosen words on revisit

### Game registry

`src/lib/curriculum/games.ts` describes every game and subject: name, icon, description (may depend on the card language), card look, settings it reads, `minWords` and variants. The English game menu, the math menu and the landing page render from it; menu cards are `MenuCard` links (`<a href>`). A game whose `minWords` the word set cannot fill with distinct words (`hasRound`: no two with the same English or Czech text) shows disabled with the reason, and its URL goes back to the menu.

### Primary language setting

`primaryLanguage` store in `game.ts` — persisted in `localStorage` (`hrave-uceni:primary-language`).

- Toggled in the settings panel of the game menu (`GameMenu.svelte`)
- Values: `'cs'` (default) or `'en'`
- Affects games where it makes sense: Quiz, True/False, Learn, Memory Chain
- When primary is Czech: question/card shows Czech text, answers in English
- When primary is English: question/card shows English text (no emoji icons — use ❓ placeholder), answers in Czech
- Primary text is displayed large + orange (primary style), secondary text small + dark

### Navigation

Route pages and layouts navigate with `goto(routes...)` or `<a href={routes...}>`. The header's back link goes to `page.data.back`.

Games pass `destroySignal()` (or a `sequence` signal from it) to every `speakWord`/`speak`, so their speech stops when they are destroyed. `onDestroy(cancelSpeech)` stays in the components as a backstop (Results relies on it); never put `cancelSpeech` in a layout.

### Speech (TTS)

`src/lib/speech/tts.ts` — two-tier TTS with pre-generated audio files and Web Speech API fallback.

**Pre-generated audio** (primary):
- Word audio in `static/audio/words/`, named by word id: `{id}_en.mp3` and `{id}_cs.mp3` (a homonym such as `cold-adj` has its own files)
- System sounds in `static/audio/system/`, named `{key}_{lang}.mp3`, where `key` is the sound id with `_` turned into `-`
- File names come from `src/lib/audio/keys.ts` (`wordAudioPath`, `soundAudioPath`); the script uses the same rule. Language suffix uses underscore: `pencil-case_en.mp3`
- System sound definitions live in `src/lib/data/sounds.json` (single source of truth for app + script)
- Generated via `scripts/generate-audio.py` using Edge TTS (see below)

**Public API:**
- `speakWord(word, lang, signal?)`: speaks a vocabulary word, looks up `/audio/words/{id}_{lang}.mp3`
- `speak(sound, signal?)`: speaks a system sound, looks up `/audio/system/{key}_{lang}.mp3`
- Both resolve a `SpeakStatus`: `done`, `cancelled` (newer speech, `cancelSpeech()` or the signal aborted) or `failed` (no file and no Web Speech). Only `failed` audio falls back to Web Speech; an AbortError from `play()` is `cancelled`.
- `sounds` — system sound constants loaded from `src/lib/data/sounds.json`
- `cancelSpeech()`: stops any playing audio and Web Speech; the pending promise resolves `cancelled`
- `Language` type: `'en' | 'cs'`

**Web Speech API** (fallback):
- Used when no audio file exists or playback fails
- `synth` is `null` on server and in browsers without `speechSynthesis` — all functions are null-safe
- Voice selection scores voices by quality keywords (Natural > Online > Google > Microsoft > default > eSpeak)

**Generating audio files:**

```bash
python scripts/generate-audio.py
```

Requirements: `pip install edge-tts pydub audioop-lts` + ffmpeg and ffprobe on PATH.

The script reads every `words.json` under `static/` (as the content tests find them) and `src/lib/data/sounds.json`, generates EN (en-GB-SoniaNeural) and CS (cs-CZ-VlastaNeural) mp3 files and trims leading/trailing silence. `static/audio/manifest.json` records what each file says: a missing file or a changed text is generated, an existing file without an entry is recorded as it is, files and entries of removed words are deleted. Files and the manifest are written atomically, so an interrupted run leaves no broken file. `--dry-run` lists the work and writes nothing. A content test fails when the manifest does not match the current texts. Delete a file to regenerate it anyway.

### Game timer

`src/lib/state/timer.svelte.ts`: the `timer` object (runes) shown in the sticky header (top right).

- `timer.start()`: resets and starts (in `onMount` of each game component)
- `timer.stop()`: freezes the time (when the game finishes)
- `timer.hide()`: hides and resets (in `onDestroy` of each game component)
- `timer.seconds`, `timer.visible`, `timer.icon` are reactive; `formatTimer()` gives `MM:SS`, capped at `99:59`

### Stored state

- `src/lib/state/storage.ts`: `appStorage`, a localStorage wrapper that never throws (blocked or full storage falls back to memory). Never use `localStorage` directly.
- `src/lib/state/persisted.svelte.ts`: `persisted(key, { parse, default })`, a reactive `.value` read lazily from storage; invalid values give the default. Assign new values, do not mutate.
- `src/lib/state/migrations.ts`: ordered steps run by `init` in `src/hooks.client.ts` before the app starts; the version is in `hrave-uceni:storage-version`. Keys outside the `hrave-uceni:` prefix are never touched.
- Game settings (word counts, math limits): defined once in `src/lib/curriculum/settings.ts` (kind, limits, default; `normalizeTrain` keeps train min ≤ max). Read and write them with `subjectSettings('english' | 'math')` from `src/lib/state/settings.svelte.ts`: `get(id)`, `set(id, value)` (made valid, related values follow), `def(id)` for limits in settings screens. Stored as `hrave-uceni:en:<id>` and `hrave-uceni:math:<id>`.
- `src/lib/state/theme.svelte.ts`: `theme.preference` (persisted) and `theme.timeOfDay`; `auto` re-checks the clock every minute.
- Rune unit tests (`*.svelte.test.ts`) need `// @vitest-environment jsdom`.

**Scoring config** is centralized in `src/lib/data/scoring.ts`:
- `ScoringMode`: `'score' | 'pexeso' | 'chain'`
- Score-based: Quiz, True/False (≥90% 🥇 / ≥60% 🥈 / <60% 🥉)
- Time-based, per unit played: Pexeso (<20s / <40s / ≥40s per pair), Memory Chain (<10s / <20s / ≥20s per card, but only if all correct)
- `ScoreIcon` component — renderless, sets timer icon reactively based on game mode and elapsed time
- `getTimerIcon(mode, seconds)` — returns medal emoji for current time

### Game modes

- **Learn** (`learn`): Vocabulary cards with TTS. Click to hear primary → secondary language. Respects primary language setting.
- **Pexeso** (`pexeso`): Memory card matching game. Find CZ-EN pairs. Time-based scoring.
- **Quiz** (`quiz`): Multiple choice (4 options). Max 10 questions. Respects primary language. English cards show ❓ placeholder until answered, then reveal emoji with flip animation.
- **True/False** (`truefalse`): Shows word + translation (correct or wrong), player decides. Both languages are spoken. Score-based. Max 10 cards.
- **Memory Chain** (`chain`): Shows the cards (2 to 6, setting `max-chain`, default 3) in primary language, player must reorder shuffled target-language cards to match. Drag & drop (mouse + touch). Time-based scoring if all correct, score-based if errors.

### Card speaking behavior

**All cards that are being read aloud must be visually highlighted** — purple border + background (#F5F3FF) with pulsing box-shadow (speakPulse animation or transition). This is consistent across all game modes.

Rules for card click-to-speak:
- **Same card**: cannot be clicked again while speaking (prevents interrupting its own speech)
- **Different card**: clicking a different card interrupts the previous speech and starts new one
- **During answer evaluation** (Quiz, TrueFalse): card is not clickable (`locked` flag)
- Each game tracks which card is speaking: Learn uses `speakingIdx`, Pexeso uses `speakingCardId`, Quiz/TrueFalse use `speaking` boolean, MemoryChain uses `speakingKey`
- Reading a card is a `sequence` (`src/lib/lifecycle.ts`): starting a new reading aborts the older one, so stale chains never override current state

### State in components

Components use Svelte 5 runes (`$state`, `$derived`, `$effect`). Key patterns:

- **Init**: every game starts once, synchronously, from its props when it is created (no `$effect` that restarts it). A new word set or variant remounts it: the `[wordSet]` layout (by word set), the `[game]` page (by game) and the Math Learn and Pyramid pages wrap it in `{#key}`; Cauldron and Train get their content from a page load without params.
- **Round generators** are pure functions with an injected `random` in `src/lib/games/english/` (`pickRound`, `quizOptions`, `trueFalseCards`, `pexesoBoard`, speech matching) and `src/lib/games/math/` (pyramid, arithmetic, cauldron, train, stories). A round never holds two words with the same English or Czech text; a True/False decoy is never a valid translation. Components only render and run the flow.

- **Quiz**: Question advancement is imperative (`advanceToNext()` after the answer flow), not reactive. An option is previewed on the first click and confirmed on the second; the preselection resets after 10 s.
- **Pexeso**: Card state is mutated directly on `$state` objects. `locked` flag prevents clicks during match evaluation.
- **Learn**: a `sequence` aborts the older reading when the user clicks a different card mid-speech.
- **TrueFalse**: `locked` flag blocks all interaction during answer evaluation. A `sequence` cancels pending readings; the answer flow runs with `runSteps` on the destroy signal.
- **MemoryChain**: `speakingKey` tracks which card is speaking across all phases (memorize/sort/done).

### Words data

Content lives in `static/content/` (`grade-1/english/words.json`, `shared/cauldron.json`, `shared/train-incidents.json`, `shared/dictionary.json`; paths in `src/lib/content/paths.ts`), fetched at runtime and editable after the build. Types are in `src/lib/content/types.ts`, validators in `src/lib/content/validate.ts`; `tests/unit/content.test.ts` runs the same validators on the real files.

Word schema: `{ id: string, en: string, cz: string, emoji: string, ipa: string }`. `ipa` is British (the en-GB voice; `əʊ`, `e`, `eə`, no `r` after a vowel) in every file, the dictionary included: the Speech game matches homophones by equal IPA. `id` is mandatory and is the word's identity in every grade and category (games compare and key by `id`, never by `en`): lowercase letters, digits and hyphens (`pencil-case`); homonyms get a suffix (`cold-adj`).
Category schema: `{ id: string, name: string, icon: string, words: Word[] }`

The `id` field is used in URLs — keep it URL-safe (lowercase, no spaces).

## Conventions

- Czech UI language, English/Czech word content
- **All route segments must be in English** (e.g. `/english/unit1/learn`, not `/anglictina/unit1/uceni`)
- Svelte 5 runes mode (`$state`, `$derived`, `$effect`, `$props`) — no legacy `let`/`export let` or `$:` syntax
- Components use `interface Props` pattern with `$props()`
- CSS is scoped per component, shared styles/animations in `global.css`
- CSS variables defined in `:root` in `global.css` — used across all components
- No external CSS framework — hand-written styles with Baloo 2 (headings) + Nunito (body) fonts
- Navigation via `routes` (`src/lib/routes.ts`) in route pages only; never hardcode paths
- Audio file naming: word id, underscore before the language suffix (`pencil-case_en.mp3`)
- **Cards being read aloud must be highlighted** (purple border + background + pulse/transition). Consistent across all games.
- **Don't use slideUp/entry animations on game cards** that re-render between questions — causes unwanted re-animation after speech ends. Use CSS transitions for property changes instead.
- **Same card click-to-speak must be blocked while speaking**, but clicking a different card is allowed (interrupts previous)

## Common pitfalls

- **Speech + component lifecycle**: speech stops with the component's destroy signal; `onDestroy(cancelSpeech)` is a backstop. Do NOT put `cancelSpeech` in layout effects — it fires on mount and kills speech that child components start in their own effects.
- **Speech, delays and timers** (`src/lib/lifecycle.ts`): every game takes `destroySignal()` during init and passes it (or a `sequence` signal derived from it) to `speakWord`, `speak`, `delay` and `after` (never a bare `setTimeout`). A card reading stops on `cancelled`; a game flow (answer, then next question) uses `runSteps(destroyed, [...])`, which stops only when the game is left, never on a cancelled or failed phrase, so the game cannot stall on speech.
- **Pexeso card reactivity**: Cards are `$state` objects mutated in-place. Svelte 5 tracks property changes on `$state` objects, so `card.flipped = true` triggers reactivity correctly.
- **Results URLs**: build them with `routes.english.results(grade, wordSet, result)`, never by hand; `resultToParams` / `resultFromParams` are the only format.
- **body::before overlay**: `global.css` has a decorative gradient `body::before` with `pointer-events: none` — without this, it blocks all clicks.
- **Custom selection route**: `custom` is a word set like a category id (the validator reserves it); the picker is the static `custom/select`.
