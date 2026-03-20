# CLAUDE.md

## Project overview

A vocabulary learning game for children (~7 years old) learning English. Built with SvelteKit 2 + Svelte 5 (runes mode) + TypeScript. Outputs a static SPA via `@sveltejs/adapter-static`.

The app has three game modes (Learn, Pexeso, Quiz) across multiple word categories loaded from `static/words.json`.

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
- `/anglictina/` — vocabulary game (this app)
- `/matematika/` — (future, example)

Each app has its own layout in `src/routes/[appName]/+layout.svelte`. The root layout (`src/routes/+layout.svelte`) is generic — only loads global CSS.

### Routing

No `paths.base` is configured. Routes are explicit filesystem paths under `src/routes/anglictina/`.

Route pattern: `/anglictina/[categoryId]/[gameMode]`

URL building uses the `appUrl()` helper from `$lib/stores/game.ts`, which prepends `APP_BASE` (`'/anglictina'`). All navigation in components uses `goto(appUrl(...))` — never hardcoded strings.

Static adapter uses `200.html` fallback for SPA routing (`ssr: false`, `prerender: false`).

### Data flow

1. `anglictina/+layout.svelte` loads categories via `loadCategories()` on mount → `categories` store
2. Route pages read `categoryId` from `$page.params`, look up the category via `findCategory()`
3. Components receive `words: Word[]` and `categoryId: string` as props
4. Quiz/Pexeso results are passed via URL query params (`?correct=N&total=M`) — survives page refresh

### Navigation

All navigation uses SvelteKit's `goto()` from `$app/navigation` combined with `appUrl()` from `$lib/stores/game`.

```typescript
// appUrl() examples:
appUrl()                    // → '/anglictina'
appUrl('unit5')             // → '/anglictina/unit5'
appUrl('unit5', 'kviz')     // → '/anglictina/unit5/kviz'
appUrl('unit5', 'vysledky?correct=8&total=10')
                            // → '/anglictina/unit5/vysledky?correct=8&total=10'
```

Components clean up speech via `onDestroy(cancelSpeech)` — not in layout, to avoid cancelling speech that components initiate on mount.

### Speech (TTS)

`src/lib/speech/tts.ts` — two-tier TTS with pre-generated audio files and Web Speech API fallback.

**Pre-generated audio** (primary):
- Word audio in `static/audio/words/`, named `{english_word}-en.mp3` and `{english_word}-cs.mp3`
- System sounds in `static/audio/system/`, named `{id}.mp3`
- Multi-word keys use underscores: `pencil_case-en.mp3`
- Generated via `scripts/generate-audio.py` using Edge TTS (see below)

**Public API:**
- `speakWord(word: Word, lang: Language)` — speaks a vocabulary word, looks up `/audio/words/{en_key}-{lang}.mp3`
- `speak(sound: Sound)` — speaks a system sound, looks up `/audio/system/{id}.mp3`
- `sounds` — predefined system sound constants (correct, correct_answer_is, great_champion, good_job, dont_give_up)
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

The script reads `static/words.json`, generates EN (en-GB-SoniaNeural) and CS (cs-CZ-VlastaNeural) mp3 for each word, trims leading/trailing silence, and saves to `static/audio/`. Skips files that already exist — delete a file to regenerate it.

- Each speaking component calls `onDestroy(cancelSpeech)` for cleanup — layout does NOT cancel speech

### State in components

Components use Svelte 5 runes (`$state`, `$derived`, `$effect`). Key patterns:

- **Quiz**: `$effect` on `words` prop initializes the game. Question advancement is imperative (`nextQuestion()` called after answer), not reactive.
- **Pexeso**: Card state is mutated directly on `$state` objects. `locked` flag prevents clicks during match evaluation.
- **Learn**: Generation counter pattern (`playGeneration`) to abort stale async speech chains when user clicks a different card mid-speech.

### Words data

Primary source: `static/words.json` (fetched at runtime, editable post-build).
Fallback: `FALLBACK_CATEGORIES` in `src/lib/data/words.ts` (compiled in, used when fetch fails).

Word schema: `{ en: string, cz: string, emoji: string, hint: string }`
Category schema: `{ id: string, name: string, icon: string, words: Word[] }`

The `id` field is used in URLs — keep it URL-safe (lowercase, no spaces).

## Conventions

- Czech UI language, English/Czech word content
- Svelte 5 runes mode (`$state`, `$derived`, `$effect`, `$props`) — no legacy `let`/`export let` or `$:` syntax
- Components use `interface Props` pattern with `$props()`
- CSS is scoped per component, shared styles/animations in `global.css`
- CSS variables defined in `:root` in `global.css` — used across all components
- No external CSS framework — hand-written styles with Fredoka (headings) + Nunito (body) fonts
- Navigation via `appUrl()` helper — never hardcode `/anglictina` in components

## Common pitfalls

- **Speech + component lifecycle**: `speak()` calls `synth.cancel()` internally before speaking. Components use `onDestroy(cancelSpeech)` to stop speech when navigating away. Do NOT put `cancelSpeech` in layout effects — it fires on mount and kills speech that child components start in their own effects.
- **Learn generation counter**: When user clicks card B while card A is still speaking, the old `playCard` async chain must abort. The `playGeneration` counter ensures stale chains exit at each `await` checkpoint.
- **Pexeso card reactivity**: Cards are `$state` objects mutated in-place. Svelte 5 tracks property changes on `$state` objects, so `card.flipped = true` triggers reactivity correctly.
- **Quiz double-shuffle**: The `$effect` creates `queue` from `shuffle(words)`. `buildOptions` also shuffles the 4 answer options. These are intentionally separate shuffles.
- **appUrl and query params**: `appUrl('unit5', 'vysledky?correct=8&total=10')` works because segments are joined with `/`. The query string is part of the last segment — not a separate parameter.
