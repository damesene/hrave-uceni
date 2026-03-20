# CLAUDE.md

## Project overview

A vocabulary learning game for children (~7 years old) learning English. Built with SvelteKit 2 + Svelte 5 (runes mode) + TypeScript. Outputs a static SPA via `@sveltejs/adapter-static`.

The app has three game modes (Learn, Pexeso, Quiz) across multiple word categories loaded from `static/words.json`. Users can also create a custom word selection from any combination of categories/words.

## Commands

```bash
npm run dev          # Dev server at localhost:5173
npm run build        # Static build → build/
npm run preview      # Preview production build
npm run check        # Type checking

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

`[[selectionId]]` is an optional parameter (SvelteKit double-bracket syntax). Currently only `latest` is used, but the route is ready for future saved selections.

URL building uses the `appUrl()` helper from `$lib/stores/game.ts`, which prepends `APP_BASE` (`'/english'`). All navigation in components uses `goto(appUrl(...))` — never hardcoded strings.

```typescript
appUrl()                        // → '/english'
appUrl('unit5')                 // → '/english/unit5'
appUrl('unit5', 'quiz')         // → '/english/unit5/quiz'
appUrl('unit5', 'results?correct=8&total=10')
                                // → '/english/unit5/results?correct=8&total=10'
appUrl('custom', 'latest')      // → '/english/custom/latest'
```

Static adapter uses `200.html` fallback for SPA routing (`ssr: false`, `prerender: false`).

### Layout

The `/english` layout has a **sticky header** (fixed height 56px, doesn't scroll):
- Back/Home button (absolute-positioned left)
- Centered app title + category name (without changing header height)
- Game timer (absolute-positioned right, visible only during games)

The home page (`/`) has its own layout without the sticky header.

### Data flow

1. `english/+layout.svelte` loads categories via `loadCategories()` on mount → `categories` store
2. Route pages read `categoryId` from `$page.params`, look up the category via `findCategory()`
3. Components receive `words: Word[]` as props (and `categoryId: string` where needed for results navigation)
4. Quiz/Pexeso results are passed via URL query params (`?correct=N&total=M&time=S`) — survives page refresh. `time` is only set by Pexeso for time-based scoring.

### Custom word selection

- Picker at `/english/custom` lets users select words from any category
- Selection stored in `customWords` writable store, persisted to `localStorage` (`hrave-uceni:custom-words`)
- Game modes at `/english/custom/latest/learn|quiz|pexeso|results` read from the store
- Picker pre-selects previously chosen words on revisit

### Navigation

All navigation uses SvelteKit's `goto()` from `$app/navigation` combined with `appUrl()` from `$lib/stores/game`. Back navigation in the sticky header uses "go up one path segment" logic.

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
- `setTimerIcon(icon)` — sets an icon next to the timer (used by Pexeso for live rating)
- Timer display: `MM:SS`, max `99:59`
- Timer state is in stores (`timerSeconds`, `timerStopped`, `timerIcon`, `timerVisible`), rendered by the layout

**Scoring by game mode:**
- **Learn**: timer is informational only, no scoring impact
- **Quiz**: timer is informational only, scoring based on correct/total answers (≥90% / ≥60% / <60%)
- **Pexeso**: scoring based on completion time (<2min 🏆 / <4min 😊 / ≥4min 💪). Timer icon updates live to show current rating. Time passed to results via `?time=S` query param.

### State in components

Components use Svelte 5 runes (`$state`, `$derived`, `$effect`). Key patterns:

- **Quiz**: `$effect` on `words` prop initializes the game. Question advancement is imperative (`nextQuestion()` called after answer), not reactive.
- **Pexeso**: Card state is mutated directly on `$state` objects. `locked` flag prevents clicks during match evaluation. Time-based rating icon updates via `$effect` on `$timerSeconds`.
- **Learn**: Generation counter pattern (`playGeneration`) to abort stale async speech chains when user clicks a different card mid-speech.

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

## Common pitfalls

- **Speech + component lifecycle**: Components use `onDestroy(cancelSpeech)` to stop speech when navigating away. Do NOT put `cancelSpeech` in layout effects — it fires on mount and kills speech that child components start in their own effects.
- **Learn generation counter**: When user clicks card B while card A is still speaking, the old `playCard` async chain must abort. The `playGeneration` counter ensures stale chains exit at each `await` checkpoint.
- **Pexeso card reactivity**: Cards are `$state` objects mutated in-place. Svelte 5 tracks property changes on `$state` objects, so `card.flipped = true` triggers reactivity correctly.
- **Quiz double-shuffle**: The `$effect` creates `queue` from `shuffle(words)`. `buildOptions` also shuffles the 4 answer options. These are intentionally separate shuffles.
- **appUrl and query params**: `appUrl('unit5', 'results?correct=8&total=10')` works because segments are joined with `/`. The query string is part of the last segment — not a separate parameter.
- **body::before overlay**: `global.css` has a decorative gradient `body::before` with `pointer-events: none` — without this, it blocks all clicks.
- **Custom selection route**: `/english/custom` (picker) and `/english/custom/latest` (game menu) share one `[[selectionId]]` route. When `selectionId` is undefined → picker view, when set → game menu.
