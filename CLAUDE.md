# CLAUDE.md

## Project overview

A vocabulary learning game for children (~7 years old) learning English. Built with SvelteKit 3 + Svelte 5 (runes mode) + TypeScript 6 on Vite 8, Node 26 and pnpm. Outputs a static SPA via `@sveltejs/adapter-static` 4.

Stack notes (SvelteKit 3):
- No `svelte.config.js`: SvelteKit and vite-plugin-svelte options are passed to `sveltekit({...})` in `vite.config.ts`.
- Import app code with `#lib/...` and the file extension (`#lib/stores/game.js`, `#lib/components/Quiz.svelte`); `$lib` no longer exists (`imports` in `package.json`).
- Page state comes from `$app/state` (`page.params`, `page.url`), never `$app/stores`.
- `tsconfig.json` extends `$app/tsconfig`; `e2e/` and `scripts/` have their own tsconfig.

The app has five game modes (Learn, Pexeso, Quiz, True/False, Memory Chain) across multiple word categories loaded from `static/words.json`. Users can also create a custom word selection from any combination of categories/words.

## Commands

```bash
pnpm dev             # Dev server at localhost:5173
pnpm build           # Static build → build/
pnpm preview         # Preview production build
pnpm check           # Type checking (svelte-check)
pnpm lint            # Prettier check + ESLint (warning cap)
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
- `/english/[categoryId]/[gameMode]` — standard categories
- `/english/custom/[[selectionId]]/[gameMode]` — custom word selection

Game modes: `learn`, `pexeso`, `quiz`, `truefalse`, `chain`

`[[selectionId]]` is an optional parameter (SvelteKit double-bracket syntax). Currently only `latest` is used, but the route is ready for future saved selections.

URL building uses the `appUrl()` helper from `#lib/stores/game.js`, which prepends `APP_BASE` (`'/english'`). All navigation in components uses `goto(appUrl(...))`, never hardcoded strings.

```typescript
appUrl()                        // → '/english'
appUrl('unit5')                 // → '/english/unit5'
appUrl('unit5', 'quiz')         // → '/english/unit5/quiz'
appUrl('unit5', 'results?correct=8&total=10')
                                // → '/english/unit5/results?correct=8&total=10'
appUrl('custom', 'latest')      // → '/english/custom/latest'
```

Static adapter uses `index.html` as the SPA fallback (`ssr: false`, `prerender: false`); adapter options are in `sveltekit({...})` in `vite.config.ts`.

### Layout

The `/english` layout has a **sticky header** (fixed height 56px, doesn't scroll):
- Back/Home button (absolute-positioned left)
- Centered app title + category name (without changing header height)
- Game timer (absolute-positioned right, visible only during games)

The home page (`/`) has its own layout without the sticky header.

### Data flow

1. `english/+layout.svelte` loads categories via `loadCategories()` on mount → `categories` store
2. Route pages read `categoryId` from `page.params` (`$app/state`), look up the category via `findCategory()`
3. Components receive `words: Word[]` as props (and `categoryId: string` where needed for results navigation)
4. Results are passed via URL query params (`?correct=N&total=M&time=S&mode=X`) — survives page refresh

### Custom word selection

- Picker at `/english/custom` lets users select words from any category (includes "select all")
- Selection stored in `customWords` writable store, persisted to `localStorage` (`hrave-uceni:custom-words`)
- Game modes at `/english/custom/latest/learn|quiz|...` read from the store
- Picker pre-selects previously chosen words on revisit

### Primary language setting

`primaryLanguage` store in `game.ts` — persisted in `localStorage` (`hrave-uceni:primary-language`).

- Toggled via `LanguageToggle` component on the game menu page
- Values: `'cs'` (default) or `'en'`
- Affects games where it makes sense: Quiz, True/False, Learn, Memory Chain
- When primary is Czech: question/card shows Czech text, answers in English
- When primary is English: question/card shows English text (no emoji icons — use ❓ placeholder), answers in Czech
- Primary text is displayed large + orange (primary style), secondary text small + dark

### Navigation

All navigation uses SvelteKit's `goto()` from `$app/navigation` combined with `appUrl()` from `#lib/stores/game.js`. Back navigation in the sticky header uses "go up one path segment" logic.

Components clean up speech via `onDestroy(cancelSpeech)` — not in layout, to avoid cancelling speech that components initiate on mount.

### Speech (TTS)

`src/lib/speech/tts.ts` — two-tier TTS with pre-generated audio files and Web Speech API fallback.

**Pre-generated audio** (primary):
- Word audio in `static/audio/words/`, named `{english_word}_en.mp3` and `{english_word}_cs.mp3`
- System sounds in `static/audio/system/`, named `{id}_cs.mp3` (or `_en.mp3`)
- Multi-word keys use hyphens, language suffix uses underscore: `pencil-case_en.mp3`
- System sound definitions live in `src/lib/data/sounds.json` (single source of truth for app + script)
- Generated via `scripts/generate-audio.py` using Edge TTS (see below)

**Public API:**
- `speakWord(word: Word, lang: Language)` — speaks a vocabulary word, looks up `/audio/words/{key}_{lang}.mp3`
- `speak(sound: Sound)` — speaks a system sound, looks up `/audio/system/{id}_{lang}.mp3`
- `sounds` — system sound constants loaded from `src/lib/data/sounds.json`
- `cancelSpeech()` — stops any playing audio + Web Speech
- `Language` type: `'en' | 'cs'`

**Web Speech API** (fallback):
- Used when no audio file exists or playback fails
- `synth` is `null` on server and in browsers without `speechSynthesis` — all functions are null-safe
- Voice selection scores voices by quality keywords (Natural > Online > Google > Microsoft > default > eSpeak)

**Generating audio files:**

```bash
python scripts/generate-audio.py
```

Requirements: `pip install edge-tts pydub audioop-lts` + ffmpeg on PATH.

The script reads `static/words.json` and `src/lib/data/sounds.json`, generates EN (en-GB-SoniaNeural) and CS (cs-CZ-VlastaNeural) mp3 files, trims leading/trailing silence. Skips files that already exist — delete a file to regenerate it.

### Game timer

`src/lib/stores/timer.ts` — global timer state displayed in the sticky header (top right).

- `startTimer()` — resets and starts the timer (called in `onMount` of each game component)
- `stopTimer()` — freezes the timer (called when game finishes)
- `hideTimer()` — hides and resets (called in `onDestroy` of each game component)
- Timer display: `MM:SS`, max `99:59`
- Timer state is in stores (`timerSeconds`, `timerStopped`, `timerIcon`, `timerVisible`), rendered by the layout

**Scoring config** is centralized in `src/lib/data/scoring.ts`:
- `ScoringMode`: `'score' | 'pexeso' | 'chain'`
- Score-based: Quiz, True/False (≥90% 🥇 / ≥60% 🥈 / <60% 🥉)
- Time-based: Pexeso (<2min / <4min / ≥4min), Memory Chain (<30s / <60s / ≥60s, but only if all correct)
- `ScoreIcon` component — renderless, sets timer icon reactively based on game mode and elapsed time
- `getTimerIcon(mode, seconds)` — returns medal emoji for current time

### Game modes

- **Learn** (`learn`): Vocabulary cards with TTS. Click to hear primary → secondary language. Respects primary language setting.
- **Pexeso** (`pexeso`): Memory card matching game. Find CZ-EN pairs. Time-based scoring.
- **Quiz** (`quiz`): Multiple choice (4 options). Max 10 questions. Respects primary language. English cards show ❓ placeholder until answered, then reveal emoji with flip animation.
- **True/False** (`truefalse`): Shows word + translation (correct or wrong), player decides. Both languages are spoken. Score-based. Max 10 cards.
- **Memory Chain** (`chain`): Shows 3 cards in primary language, player must reorder shuffled target-language cards to match. Drag & drop (mouse + touch). Time-based scoring if all correct, score-based if errors.

### Card speaking behavior

**All cards that are being read aloud must be visually highlighted** — purple border + background (#F5F3FF) with pulsing box-shadow (speakPulse animation or transition). This is consistent across all game modes.

Rules for card click-to-speak:
- **Same card**: cannot be clicked again while speaking (prevents interrupting its own speech)
- **Different card**: clicking a different card interrupts the previous speech and starts new one
- **During answer evaluation** (Quiz, TrueFalse): card is not clickable (`locked` flag)
- Each game tracks which card is speaking: Learn uses `speakingIdx`, Pexeso uses `speakingCardId`, Quiz/TrueFalse use `speaking` boolean, MemoryChain uses `speakingKey`
- Generation counter pattern (`speakGen`) prevents stale async speech promises from overriding current state

### State in components

Components use Svelte 5 runes (`$state`, `$derived`, `$effect`). Key patterns:

- **Quiz**: `$effect` on `words` prop initializes the game. Question advancement is imperative (`nextQuestion()` called after answer), not reactive. Hover preview is "armed" only after mouse leaves the options grid (prevents interrupting question speech on page load).
- **Pexeso**: Card state is mutated directly on `$state` objects. `locked` flag prevents clicks during match evaluation.
- **Learn**: Generation counter pattern (`playGeneration`) to abort stale async speech chains when user clicks a different card mid-speech.
- **TrueFalse**: `locked` flag blocks all interaction during answer evaluation. `speakGen` counter cancels pending speech chains.
- **MemoryChain**: `speakingKey` tracks which card is speaking across all phases (memorize/sort/done).

### Words data

Primary source: `static/words.json` (fetched at runtime, editable post-build).
Fallback: `FALLBACK_CATEGORIES` in `src/lib/data/words.ts` (compiled in, used when fetch fails).

Word schema: `{ en: string, cz: string, emoji: string }`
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
- Navigation via `appUrl()` helper — never hardcode `/english` in components
- Audio file naming: hyphens in word names, underscore before language suffix (`pencil-case_en.mp3`)
- **Cards being read aloud must be highlighted** (purple border + background + pulse/transition). Consistent across all games.
- **Don't use slideUp/entry animations on game cards** that re-render between questions — causes unwanted re-animation after speech ends. Use CSS transitions for property changes instead.
- **Same card click-to-speak must be blocked while speaking**, but clicking a different card is allowed (interrupts previous)

## Common pitfalls

- **Speech + component lifecycle**: Components use `onDestroy(cancelSpeech)` to stop speech when navigating away. Do NOT put `cancelSpeech` in layout effects — it fires on mount and kills speech that child components start in their own effects.
- **Speech generation counter**: When speech is interrupted (by clicking another card, answering, etc.), stale async chains must not override current state. Use `speakGen` counter and check at each `await` checkpoint. Increment `speakGen` when interrupting.
- **Pexeso card reactivity**: Cards are `$state` objects mutated in-place. Svelte 5 tracks property changes on `$state` objects, so `card.flipped = true` triggers reactivity correctly.
- **Quiz hover preview arming**: `hoverArmed` flag prevents `onmouseenter` from firing on page load when cursor is already over an option. Armed only after mouse leaves the options grid. Reset on each new question.
- **appUrl and query params**: `appUrl('unit5', 'results?correct=8&total=10')` works because segments are joined with `/`. The query string is part of the last segment — not a separate parameter.
- **body::before overlay**: `global.css` has a decorative gradient `body::before` with `pointer-events: none` — without this, it blocks all clicks.
- **Custom selection route**: `/english/custom` (picker) and `/english/custom/latest` (game menu) share one `[[selectionId]]` route. When `selectionId` is undefined → picker view, when set → game menu.
