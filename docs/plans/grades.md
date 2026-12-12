# Plan: school grades (třídy) and the foundations they need

Status: approved by the owner (all decisions in section 3 confirmed; D10 changed to a mandatory `id`; grade 2 English content is in scope as Phase 3). Reviewed twice (section 9).

Implementation: all phases (0, U, 1, 2, 3) are done on branch `feature/grades`, each step reviewed and its fixes reviewed again; `pnpm verify` is green. Not yet done: the owner's review of the grade 2 words (emoji, Czech unit names), push and CI on GitHub. Differences from this plan:
- Playwright moved to 1.66 in its own change after the review (1.66.0 was not out yet at the stack step).
- Grade 2 is no longer empty, so the D3 empty state and the disabled-subject redirect are covered by unit tests with a mocked config instead of e2e.
- Found while adding grade 2 and fixed: Speech accepts numbers said as digits and words with spaces or hyphens; Memory Chain cards wrap (3 per line on phones); the header subtitle ends in an ellipsis on phones.

## 1. Goal

- Everything that exists today becomes **grade 1**.
- **Grade 2** exists but is empty; it will later get the same subjects (English, Math) with new content.
- Future: more grades, subjects and games; each grade can have the same or different subjects, games and game variants.
- A game can be shared between grades with only different data or settings (English will likely share all games).
- The grade is chosen at the very start, stored in `localStorage`, not asked again, easy to change and always visible (at least on the subject and category screens).

Quality bar: no new feature is built on code that is known to be wrong. Refactors and bug fixes that the grade work depends on, or that would otherwise be copied into every new grade, are done **before** the grade work, behind tests written first.

## 2. Current state (facts from the code)

| Area | Today | Problem for grades |
|---|---|---|
| Routes | `src/routes/english/**`: 3 menu pages + 14 game/result pages, 7 game/result pages are near copies between `[categoryId]` and `custom/[[selectionId]]`; `src/routes/math/**` | Every route would move; duplicates would move with them |
| Menus | Subject list hardcoded in `src/routes/+page.svelte` (`href="/english"`, `href="/math"`); game lists hardcoded in `GameMenu.svelte` and `src/routes/math/+page.svelte` | Cannot show a subject or game per grade |
| Data | `static/words.json`, `cauldron.json`, `train-incidents.json`, `dictionary.json`; fetched inside components (`words.ts:17`, `CauldronGame.svelte:184`, `TrainGame.svelte:126`, `SpeechRecognition.svelte:147`) and in `onMount` of the English layout into a global `categories` store | Data source is fixed; nothing reloads when the grade changes |
| Word identity | Games identify words by `en`: Quiz `answerKey = w.en` and keyed `#each (o.en)` (`Quiz.svelte:78,176`), Pexeso matches `first.en === second.en` (`Pexeso.svelte:92`) and rebuilds a `Word` before speaking (`:67`), MemoryChain compares and keys by `en` (`MemoryChain.svelte:71,80,157-223`), Learn keys by `en` (`Learn.svelte:43`); picker uses `en::cz` (`custom/[[selectionId]]/+page.svelte:13`) | Two words with the same `en` (homonyms, or one word in two categories of a custom selection) crash keyed blocks and mismatch pairs |
| Navigation | `appUrl()` / `mathUrl()` with fixed `/english`, `/math`; game components call `goto()` themselves (also the math "Nastavení/Výběr" buttons) and build result URLs by string concatenation; `categoryId` prop used as a path fragment (`custom/latest`) | Games are tied to one URL scheme |
| Route guards | `$effect(() => goto(...))` in pages | Renders, then redirects; duplicated |
| Headers | Two near-identical layouts parsing `pathSegments[1]` / `[2]`; back = "up one path segment" | Indices shift with a grade prefix; grade badge would be added twice |
| Persistent state | Six hand-written variants (`createPersistedNumber` twice, `createPersistedBoolean` `math.ts:9`, `customWords`, `primaryLanguage`, `timeOfDay`); numbers not clamped; non-array custom-words JSON crashes the picker (`+page.svelte:15`) | No single place for per-grade keys, validation or migration |
| Custom selection | Full `Word` objects (`game.ts:12-32`); duplicates kept when two categories share a word (`+page.svelte:57`) | Stale after content edits; duplicates crash games |
| Speech | `cancelSpeech` pauses the `Audio` but the `playAudioFile` promise never settles (`tts.ts:68-77`); a paused pending `play()` rejects with AbortError, which is treated as "file missing" and **speaks the old word via Web Speech** (`tts.ts:75,105-107`); a late handler of an old audio sets `currentAudio = null`, so the newer audio cannot be cancelled; pending `delay()`s resolve after `onDestroy`, so Quiz / TrueFalse can `goto(results)` from another page (`Quiz.svelte:148-149`); four different counters (`speakGen`, `playGeneration`, ...) | Every navigation change multiplies these races |
| Timers | Math games' `setTimeout`s never cleared (`CauldronGame`, `TrainGame`, `MathLearnGame`); timer cap `99*60+99` shows `99:39` (`timer.ts:17`); theme `auto` computed once (`timeOfDay.ts:35`) | Bugs |
| Game init | Games initialise inside `$effect` that reads setting stores (Quiz.svelte:96-106); first speech depends on effect order; a settings change restarts a running game | Fragile once games remount per route |
| Known bugs | MemoryChain results hardcode `total=3` (`MemoryChain.svelte:78,81`) with 2 to 6 cards allowed; TrueFalse finds the decoy by shown text (`TrueFalse.svelte:99-101`); results page casts `mode` unchecked (`results/+page.svelte:11`); `total=0` shows a blank page; medal thresholds duplicated in `TrainGame.svelte:134` and `CauldronGame.svelte:232`; a 1-word custom selection gives a 1-option Quiz and an always-true TrueFalse; Pyramid input accepts only 2 digits (`Pyramid.svelte:84`) although the max setting goes to 100, so a cell with 100 cannot be answered | Building on broken behavior |
| SvelteKit API | `$app/stores` (deprecated since 2.12, **removed in SvelteKit 3**) in 19 files | Must go with the upgrade |
| Stack versions (checked 2026-12-10 on npm) | Lockfile: Kit 2.55.0, Svelte 5.54.0, Vite 7.3.1, vite-plugin-svelte 6.2.4, TypeScript 5.9.3, adapter-static 3.x. Latest: **Kit 3.5.2** (3.0.0 released 2026-10-01), Svelte 5.60.2, **Vite 8.4.2**, **vite-plugin-svelte 7.3.3**, **adapter-static 4.0.1**, svelte-check 4.7.9, TypeScript 7.0.2 / 6.0.3 | Two majors behind; building the refactor on Kit 2 APIs would mean doing it twice |
| Audio keys | `_en` and `_cs` keyed by the English word; TS (`tts.ts:117`) and Python differ in whitespace handling; Python keeps the first `cz` per `en` (`generate-audio.py:73-75`) and skips existing files, so an edited `cz` keeps stale audio; system sounds have a second rule (`tts.ts:127`) | Wrong Czech audio for homonyms and edits |
| Script | `generate-audio.py:10-11` hardcodes a Windows ffmpeg path | Breaks elsewhere |
| Dead code | `LanguageToggle.svelte` unused (the toggle is inline in `GameMenu`) | Noise |
| Tests / tooling | No tests, linter, formatter or CI; `pnpm-lock.yaml` but docs say `npm`; mixed indentation | Nothing catches regressions |
| Docs | `README.md` describes `/anglictina/...` and `200.html`; config uses `index.html`; `CLAUDE.md` misses Math, says five English games (six), mentions non-existent `FALLBACK_CATEGORIES` | Misleading |

## 3. Decisions (confirmed)

| # | Decision | Default |
|---|---|---|
| D1 | Grade URL segment | `/1/...`, `/2/...` (id is a string in config) |
| D2 | Game settings | Per grade, with per-grade defaults and limits |
| D3 | Empty grade 2 | Visible in the picker, empty state "Zatím tu nic není" |
| D4 | Custom word selection | Per grade, from that grade's words only |
| D5 | Custom selection URL | `.../english/custom` = menu of the last selection, `.../english/custom/select` = picker (`latest` dropped) |
| D6 | Unknown URL | Friendly 404 page with "Domů". A subject, game or variant that exists but is not enabled in the grade redirects to the grade home |
| D7 | App state | Svelte 5 runes in `.svelte.ts` modules instead of `svelte/store` |
| D8 | Package manager | `pnpm` |
| D9 | Docs language | English; UI text stays Czech |
| D10 | Word identity | Every word has a **mandatory** `id` (no optional fields, no derived fallback). Format `^[a-z0-9]+(-[a-z0-9]+)*$`. One `id` = one meaning (`en` + `cz`) across **all grades**, because audio is shared; the same word may appear in several categories or grades only as an identical entry. Audio files are named by `id`. Grade 1 ids = today's slugs of `en` (verified: all 81 match existing audio files, nothing is renamed). Homonyms get a descriptive id, e.g. grade 2 `chicken-meat` ("kuřecí maso"), `cold-adj` ("chladný"), `hot-adj` ("horký") |
| D11 | When the stored grade changes | Only on an explicit choice in the grade picker (opening a link or a legacy redirect to another grade does not switch it) |
| D12 | Stack versions | Latest compatible majors: SvelteKit 3, Vite 8, vite-plugin-svelte 7, adapter-static 4, Svelte 5 latest, Node 26 (active LTS "Lithium" since 2026-12-07; Node 24 is in maintenance). **TypeScript 6.0.x, not 7**: Kit 3 accepts `^6 \|\| ^7.1`, but svelte-check 4.7.9 supports only `^5 \|\| ^6` and typescript-eslint 8.75 only `<6.1`; move to TS 7 when both support it. New tooling (Vitest 5, Playwright 1.66, ESLint 10, Prettier 3) at latest |
| D13 | Grade 2 math | Pyramids and Cauldron, numbers to 100. Train and Math Learn not in grade 2 for now (possible later as revision to 20 or as a new tens-and-ones variant). Later: Příklady added to grade 2 (docs/plans/math-problems.md). |

## 4. Target architecture

### 4.1 Routes

```
src/hooks.client.ts              init: ClientInit = migrateStorage() (synchronous, never throws)
src/params.ts                    all matchers via defineParams (@sveltejs/kit/params); a matcher returns
                                 the value or undefined: grade (GRADE_IDS only; no components, no storage),
                                 englishGame, arithmeticKind, pyramidKind (global variant sets)

src/routes/
  +layout.svelte                 global CSS, theme, Settings button
  +error.svelte                  friendly 404 / load error page
  +page.ts                       redirect to /{storedGrade} or /grades
  grades/+page.svelte            grade picker (the only place that sets the stored grade)
  english/[...rest]/+page.ts     legacy redirect → /1/english/... (query kept)
  math/[...rest]/+page.ts        legacy redirect → /1/math/...
  [grade=grade]/
    +layout.ts                   grade config
    +page.svelte                 subjects of the grade (or empty state) + grade badge
    english/
      +layout.ts                 subject enabled? load + validate words once for the grade; back
      +layout.svelte             AppHeader
      +page.svelte               category grid
      custom/select/+page.svelte picker
      [wordSet]/+layout.ts       resolve word set (category id or "custom") → words; unknown → error(404)
      [wordSet]/+page.svelte     game menu (registry, filtered by grade and minWords)
      [wordSet]/[game=englishGame]/+page.ts      game enabled? per-game extra data (Speech: dictionary)
      [wordSet]/[game=englishGame]/+page.svelte  component map; {#key page.url.pathname}
      [wordSet]/results/+page.svelte
    math/
      +layout.ts / +layout.svelte
      +page.svelte               game menu (registry, filtered by grade)
      learn/+page.svelte, learn/[kind=arithmeticKind]/+page.(ts|svelte)   variant enabled in grade?
      pyramids/+page.svelte, pyramids/[kind=pyramidKind]/+page.(ts|svelte)
      cauldron/+page.svelte, cauldron/play/+page.(ts|svelte)
      train/+page.svelte, train/play/+page.(ts|svelte)
```

- **Back target** comes from `load` data (`back`, set by layouts, overridable by pages), not from the URL path (back from `custom/select` goes to the category grid).
- The `[game]` page passes `words`, the settings the game uses and the callbacks; per-game extra data comes from its `+page.ts`.
- `load` functions have no side effects (no storage writes, no timers): `app.html` sets `data-sveltekit-preload-data="hover"`, so hovering a menu link runs them.

### 4.2 Curriculum (single source of truth, TypeScript, no component or storage imports)

```
src/lib/curriculum/
  types.ts        SubjectId, GameId, SettingDef, GameDef, SubjectDef, GradeDef
  settings.ts     setting definitions per subject (+ group normalize rules)
  games.ts        registry: id, subject, name, icon, description, accent, setting ids,
                  minWords, variants (global set)
  subjects.ts     subject metadata (name, icon, header title)
  grades.ts       GRADES: subjects, games (+ enabled variants), content paths, setting overrides
  index.ts        lookups: getGrade, gradeHasSubject, gradeGames, gradeVariants, GRADE_IDS
```

```ts
type SettingDef =
  | { kind: 'number'; min: number; max: number; default: number }
  | { kind: 'boolean'; default: boolean }
  | { kind: 'enum'; options: readonly (string | number)[]; default: string | number };

interface SettingGroup {                 // e.g. train: min ≤ max
  settings: Record<string, SettingDef>;
  normalize?: (values: Record<string, unknown>, changed?: string) => Record<string, unknown>; // changed = id just set (it wins); undefined when reading
}

// As built in 1.8: `slug` (URL segment, also the menu test id) instead of `id`, and the
// card look as `fill` (filled background), `iconColor`, `wide`, `large` instead of `accent`.
interface GameDef {
  id: GameId; subject: SubjectId; name: string; icon: string; accent: string;
  description: string | ((ctx: { primaryLanguage: 'cs' | 'en' }) => string);
  settings: string[];                    // ids of subject settings it uses (one can serve many games)
  minWords?: number;                     // English: hide/disable when the word set is smaller
  variants?: readonly string[];          // e.g. pyramids: addition | subtraction | mixed
}

interface GradeSubject {
  subject: SubjectId;
  content: Partial<Record<ContentKind, string>>;
  games: { id: GameId; variants?: string[] }[];   // variants default to all
  settings?: Record<string, Partial<SettingDef>>; // per-grade limits/defaults
}
interface GradeDef { id: string; name: string; subjects: GradeSubject[] }
```

Sharing a game between grades = the same `GameId` with other content, limits or variants. A game or variant only for one grade = code + registry entry, enabled only there. The `GameId → component` map lives in route pages.

### 4.3 Content and audio

```
static/content/grade-1/english/words.json
static/content/shared/cauldron.json
static/content/shared/train-incidents.json
static/content/shared/dictionary.json
static/audio/...                                (unchanged, shared)
```

- `src/lib/content/`: types, hand-written validators, `loadContent(fetch, path, validate)`. Loaded in `load`, passed as props; no component calls `fetch`. Invalid content → `error(500)`.
- Word identity is `word.id` (D10), required by the `Word` type and the validator. `src/lib/audio/keys.ts` builds audio file names from `word.id` and from the sound id (system sounds).
- `generate-audio.py`: same key rule, ffmpeg from `PATH`, collects words from all grades, keeps `static/audio/manifest.json` (key → spoken text) and regenerates a file when its text changed.

### 4.4 Navigation and components

- `src/lib/routes.ts`: typed URL builders on top of `resolve()` from `$app/paths` (typed route ids, `ResolvedPathname`), explicit grade argument from the start (constant `'1'` until Phase 2), `URLSearchParams` for queries.
- `src/lib/results.ts`: `GameResult`, `resultToParams` / `resultFromParams`; rejects unknown `mode`, `total <= 0`, `correct > total`, non-numeric `time` (→ redirect to the menu).
- Game components receive data, settings and callbacks only (`onfinish(result)`, `onexit()`); no `$app/navigation`, `$app/state` or `routes.ts` in `src/lib/components/**` (ESLint `no-restricted-imports`).
- Games initialise synchronously from their props when mounted (no `$effect` that restarts on a settings change); remount is driven by `{#key}`.
- Menus render `<a href>` links from the registry through one `MenuCard` component.
- `AppHeader.svelte`: back from `page.data.back`, subject title, subtitle from `page.data` (grade name + category / section), timer.

### 4.5 Speech and timers lifecycle

```ts
type SpeakStatus = 'done' | 'cancelled' | 'failed';
speakWord(word, lang, signal?): Promise<SpeakStatus>
speak(sound, signal?): Promise<SpeakStatus>
delay(ms, signal?): Promise<'done' | 'cancelled'>
```

- Starting new speech or calling `cancelSpeech()` resolves the previous one with `'cancelled'`. Only `'failed'` (file missing or decode error) falls back to Web Speech; an AbortError from a paused `play()` is `'cancelled'`.
- Audio and utterance event handlers act only if their phrase is still the current one (`current` playback in `tts.ts`).
- A card reading is a `sequence` (`src/lib/lifecycle.ts`) and stops on `'cancelled'`: another card interrupts it, and the destroy signal ends it. This replaces all `speakGen` / `playGeneration` counters.
- Game flow (answer, feedback, next question) runs with `runSteps(destroyed, steps)`: it stops only when the game is left, never on a cancelled or failed phrase, so a missing audio file or a stray click cannot stall the game. (Implemented in 1.3; refines the first draft, where every chain continued only on `'done'`.)
- Each game has an `AbortController` aborted in `onDestroy`; its `signal` goes to `speak*`, `delay` and a small timeout helper used for every game `setTimeout`.

### 4.6 State and migrations

- `src/lib/state/storage.ts`: safe wrapper around `localStorage` (every call in try/catch; storage disabled or quota → in-memory fallback).
- `src/lib/state/persisted.svelte.ts`: `persisted<T>(key, parse, default)`, rune-backed, lazy read, validates (bad value → default).
- `src/lib/state/settings.svelte.ts`: per-grade settings created on first use, cached in a plain `Map`, limits from registry + grade overrides, group `normalize` on write. Built in 1.4 grade-independent: `SubjectSettings(def, storage)` with groups whose `normalize(values, changed, defs)` gets the definitions in force. For 2.3: cache keyed by (grade, subject), a grade argument at the `subjectSettings(...)` call sites, a merged def (registry + grade overrides) passed to the constructor, `keyPrefix` `grade-<id>:en` / `grade-<id>:math`, and `def()` typed as plain `SettingDef` (literal `as const` limits no longer hold once grades override them).
- Key format: `hrave-uceni:<name>` (global) and `hrave-uceni:grade-<id>:<name>` (per grade, from 2.3). Global: `grade`, `theme`, `primary-language`, `storage-version`. Today's keys that become per grade: `hrave-uceni:en:max-game`, `hrave-uceni:en:max-pexeso`, `hrave-uceni:en:max-chain`, `hrave-uceni:math:pyramid-max`, `hrave-uceni:math:pyramid-difficulty`, `hrave-uceni:math:pyramid-no-duplicates`, `hrave-uceni:math:learn-max`, `hrave-uceni:math:learn-count`, `hrave-uceni:math:cauldron-max`, `hrave-uceni:math:cauldron-count`, `hrave-uceni:math:cauldron-ings`, `hrave-uceni:math:train-max`, `hrave-uceni:math:train-min`, `hrave-uceni:math:train-count`, `hrave-uceni:custom-words`.
- `src/lib/state/migrations.ts`: ordered steps with a version key, called from `hooks.client.ts` `init`. Each step runs in try/catch, validates shapes and drops bad values; the version is always written; the app always starts.
  - v1 → v2 (step 1.2): custom selection `Word[]` → `id[]` by `slug(en)` (valid because grade-1 ids are exactly these slugs), deduplicated; no content fetch in `init`. Ids that no longer exist are dropped when the selection is read in the word-set `load`.
  - v2 → v3 (step 2.3): the per-grade keys above copied under grade 1, old keys deleted.
  - Unit cases: empty storage, corrupt JSON, non-array selection, partial keys, already migrated, throwing storage.

## 5. Phases

Rules: each step is its own commit; `pnpm verify` green before the next step; behavior changes only where stated, with the test tables changed in the same commit.

### Phase 0: tooling and safety net

0.1 pnpm only; Node 26 LTS once for the whole plan (`.nvmrc`, `engines`, CI; jsdom 31 needs Node `^22.22.2 || ^24.15 || >=26`); remove unused `@sveltejs/adapter-auto`; `@sveltejs/adapter-static` to `devDependencies`.
0.2 `pnpm check` with zero errors and warnings.
0.3 Prettier (+ `prettier-plugin-svelte`), ESLint (`eslint-plugin-svelte` recommended, `typescript-eslint` with type information); reformat in one commit listed in `.git-blame-ignore-revs`. Rules that today's code breaks are set to `warn` and listed in the config with the step that re-enables them as `error`: `svelte/no-navigation-without-resolve` (1.7), `svelte/require-each-key` (1.6), `svelte/prefer-svelte-reactivity` (1.6, after its uses in 1.2, 1.5 and 1.6 are gone). Warnings are capped with `--max-warnings` at today's count; each step that removes warnings lowers the cap.
0.4 Vitest with the SvelteKit plugin, browser resolve conditions and `jsdom` (needed for `.svelte.ts` and `tts.ts` later); `@types/node` for tests and scripts. Tests for existing pure code: `pyramid.ts` (property tests with mocked `Math.random`), `scoring.ts`, `utils.ts`. `scripts/benchmark-pyramid.ts` is type-checked in `verify`.
0.5 Content tests on real files, found by glob (`static/**/words.json`, later `static/content/**/words.json`), never through `grades.ts`, so a file is validated as soon as it exists: JSON validates; category ids unique, URL-safe, not `custom`; vocabulary words have `en`/`cz`/`emoji`/`ipa`; within one category no `en` repeats; every vocabulary word and system sound has both audio files (`dictionary.json` excluded). Rules added by later steps: 1.2 (ids), 1.5 (IPA consistency).
0.6 Playwright, Chromium only (target devices: Chromium desktop and Chromium on Android), two projects: desktop and an Android phone viewport with touch. Runs on the real output: `pnpm build`, `build/` served by `sirv --single`. Fixture via `addInitScript`:
  - the whole `Audio` constructor replaced by a fake that loads nothing and settles `play()` and `ended` through a microtask; `speechSynthesis.speak` calls `onend`; `SpeechRecognition` / `webkitSpeechRecognition` replaced by a controllable fake;
  - Google Fonts fulfilled locally; `reducedMotion: 'reduce'` and a test stylesheet that disables CSS animations and transitions;
  - storage pre-seeded with minimum game sizes (game 3, pexeso 3, chain 2, minimal math counts) to keep play-throughs short; the seeding helper is updated in 2.3 for per-grade keys (grade 1 and grade 2);
  - test fails on console errors, page errors and failed requests, except an explicit allowlist (expected 404 documents);
  - `page.clock`: not paused in play-throughs (Svelte transitions run on `requestAnimationFrame`); paused with `fastForward` only in timer and medal tests;
  - locators use `data-testid` only (elements change from `<button>` to `<a>` in 1.8, roles would break).
0.7 Minimal `data-testid` / `data-*` attributes on game and menu elements (cards with word keys, options, answer buttons, task values). No behavior change.
0.8 Characterization e2e suite against **today's** URLs, as data tables:
  - Route table: every route renders its key element and header; back target; timer visible in games, hidden after leaving.
  - Flows: custom picker (select, confirm, menu, each game loads, preselection on revisit, empty selection → picker); settings persistence after reload on every settings screen; results for each `mode`; unknown category / type (today: redirect).
  - One play-through per finishing game (Quiz, True/False, Pexeso, Memory Chain via mouse drag, Speech, Pyramid, Math Learn, Cauldron, Train). Answers come only from `data-*` attributes, never from a known random seed.
  - Known-wrong behavior written as the correct expectation and marked `test.fail` until fixed: MemoryChain total, navigation race (answer in Quiz, press back → must stay on the menu), a word present in two categories selected in the custom picker (grade 1 has no such word, so the test serves fixture content via `page.route`), `total=0` results.
0.9 GitHub Actions: `pnpm verify` = check + lint + unit + e2e (browsers cached).
Exit: `pnpm verify` green on current behavior.

Tooling stays before the upgrade: Vitest 5 accepts Vite 7 and 8, ESLint and Prettier do not depend on Vite; only the Vitest config and the ESLint `svelteConfig` import are touched again in U.2.

### Phase U: stack upgrade (after the safety net, before any refactor)

Rationale: Kit 3 removes `$app/stores` and `svelte.config.js`, renames `$app/environment`, replaces `$lib`; the refactor must be written once, against the new APIs. Sources: https://svelte.dev/docs/kit/migrating-to-sveltekit-3, https://vite.dev/guide/migration. SvelteKit 2.70.4 already supports Vite 8, vite-plugin-svelte 7, TypeScript 6, `$app/env` and config inside `sveltekit()`, so the risky parts are split. The characterization suite must pass unchanged after every step; it is the proof of the upgrade.

U.1 SvelteKit 2.70.x, Svelte 5 latest, Vite 8, vite-plugin-svelte 7, TypeScript 6.0.x, svelte-check latest (isolates the Rolldown / Oxc and TS 6 risk). TS 6 may default `types` to `[]`: set `types` explicitly where Node types are needed.
U.2 Kit-3-ready code on Kit 2.70:
  - `svelte.config.js` → `sveltekit({ adapter, dynamicCompileOptions, ... })` in `vite.config.ts` (in Kit 3 `vite-plugin-svelte` options are top-level; a `vitePlugin` key throws, and `sv migrate` copies it unchanged, so flatten it by hand);
  - `$app/stores` → `$app/state` in all 19 files (`page.url` is read-only);
  - `$app/environment` → `$app/env` (`tts.ts:1`); since `ssr = false` the `browser` check can be dropped instead;
  - `$lib` → `#lib/*` in `package.json` `imports`, imports with `.js` / `.svelte.js` / `.svelte` extensions (132 imports); no bare `#lib` entry (there is no `src/lib/index.js`);
  - `tsconfig.json` moves to `$app/tsconfig` in U.3: Kit 2.70 does not generate it yet (Kit 3 writes it to `node_modules/$app/tsconfig`); `e2e` and `scripts` already have their own tsconfigs;
  - Vitest and ESLint configs adjusted.
U.3 SvelteKit 3 + adapter-static 4 via `npx sv migrate sveltekit-3`; `tsconfig.json` extends `$app/tsconfig` with explicit `include` and `types: ["$app/types", "node"]` (a child `types` replaces the parent's, which holds `$app/types`) (adapter options `pages`, `assets`, `fallback: 'index.html'`, `precompress`, `strict` unchanged); review `goto` (rejects URLs that match no route), `error(status, message?, props?)`.
U.4 Stack versions in `CLAUDE.md` / `README.md` (full docs rewrite stays in 2.6).
Exit: all dependencies on the latest compatible versions (D12), `pnpm verify` green, no deprecated API in use.

### Phase 1: foundations and bug fixes (URLs unchanged except D5)

1.1 Storage wrapper, persisted state, migration runner in `hooks.client.ts` (`init: ClientInit`, synchronous, never throws), timer and theme on runes; timer cap `99:59`; theme `auto` re-evaluated periodically; `LanguageToggle.svelte` deleted.
1.2 Word identity (D10), one step: `id` added to all 81 grade-1 words (one-off script, ids = current audio slugs), required in the type and validator; content test: valid format, same `id` ⇒ same `en` + `cz` across all files, same `en` + `cz` ⇒ same `id`, no `id` repeated in a category; `id` used in every game comparison and keyed block; Pexeso keeps the `Word` reference, TrueFalse keeps the decoy `Word`; picker keys by `id`, deduplicates and is a `SvelteSet`; custom selection stored as `id[]` with migration v1 → v2 (4.6); e2e with pre-seeded v1 storage. The duplicate-word `test.fail` turns green.
1.3 Speech and timers (4.5), counters removed; unit tests incl. AbortError path, preemption, abort after destroy. Race `test.fail` turns green.
1.4 Typed settings model (grade-independent for now); settings screens use it; train min ≤ max via `normalize`.
1.5 Content module (4.3): English words loaded once in `english/+layout.ts` (store removed); cauldron and train incidents via their play pages' `load`; dictionary via the Speech pages' `load`; `+error.svelte`. `ipa` required in the validator; one IPA convention (British, matching the en-GB voice and the Shine Now 2 list): grade-1 IPA and `dictionary.json` normalized; test: the same `en` has the same `ipa` in the dictionary and in all grades (the Speech game matches homophones by IPA, `SpeechRecognition.svelte:143-165`). The custom selection pages get their words from the same `load` (today a derived block repeated in the 6 game pages and the custom menu page), so a failed or invalid `words.json` shows the error page instead of a blank screen.
1.6 Pure task generators in `src/lib/games/<game>/` (English queue / options / decoys, Pyramid, Math Learn, Cauldron, Train) with an injected `random`; unit tests per generator:
  - ambiguity rule: one round never contains two words with the same displayed text in either language (Quiz distractors, Pexeso board, MemoryChain set); a TrueFalse decoy is never a valid translation of the shown word;
  - Pyramid: property tests for every `maxNum` in the limits × each variant × `noDuplicates`; when tries run out, a defined valid fallback instead of returning the last invalid candidate (`pyramid.ts:68,83,116`); `scripts/benchmark-pyramid.ts` updated, also covering max 100;
  - Cauldron: total range inclusive of `maxNum` (today `CauldronGame.svelte:85` never reaches it); invariants: every amount ≥ 1, sum = total ≤ max, for every max in the limits; limits guarantee max ≥ ingredients + 1;
  - Pyramid (and any numeric keypad) accepts as many digits as the largest possible answer;
  - synchronous game init (4.4); Train and Cauldron medals from `scoring.ts`; keyed `#each` everywhere; `svelte/require-each-key` and `svelte/prefer-svelte-reactivity` back to `error`.
1.7 `routes.ts` on top of `resolve()` from `$app/paths` with typed route ids (returns `ResolvedPathname`, so `svelte/no-navigation-without-resolve` passes and routes are type-checked; grade argument, constant `'1'`), `results.ts`; `onfinish` / `onexit` in all games incl. math exit buttons; navigation in route pages; ESLint import boundary rule; `svelte/no-navigation-without-resolve` back to `error`. MemoryChain reports the real count, results validated; their `test.fail`s turn green.
1.8 Registry and matchers (before the route consolidation that needs them): `curriculum` game and subject registry (4.2 without grades); `src/params.ts` with `defineParams` for `englishGame`, `arithmeticKind`, `pyramidKind`; `load` errors replace the `$effect` guards; English game menu, math menu and root subject list rendered from the registry via `MenuCard` and `<a href>`; `minWords` (counted as distinct displayed texts) disables games for too-small selections; descriptions depend on `primaryLanguage`. **Behavior change:** unknown category / type / game → 404 page (D6), table updated.
1.9 English route consolidation (one step): `english/[wordSet]/...`, `custom/select` (D5), one `[game=englishGame]` page with `{#key}`, unknown word set → `error(404)`, `AppHeader` for both subjects, `back` from `load` data, redirects `english/custom/latest/*` → `english/custom/*` through one legacy-mapping function with unit tests. Route table updated in the same commit.
1.10 Audio: `audio/keys.ts` (file name = `id`); Python script names files by `id`, finds content by the same glob as the tests, ffmpeg from `PATH`, text manifest; content test for audio uses the same keys. The content rule "one English word maps to one Czech translation" (needed while Czech audio is keyed by `en`) is dropped here; the id rules from 1.2 cover identity, and grade-2 homonyms (`chicken` / `chicken-meat`) need it gone.
Exit: no component imports navigation or calls `fetch`; one storage and one speech-cancellation mechanism; all ESLint rules at `error`; no bug from section 2 left; all tests green; visible changes only D5, D6 and the bug fixes.

### Phase 2: grades

2.1 Content move to `static/content/...` together with `curriculum/grades.ts` (grade 1 = everything, grade 2 = `subjects: []`) and its invariant tests: unique ids; every enabled game and variant registered; every content path exists and validates; overrides inside registry limits and of the right kind; number limits that need a minimum (Cauldron max ≥ 5) respected.
2.2 One step: routes under `[grade=grade]` (`grade` matcher returns the id or `undefined`); legacy redirects (`/english/...`, `/math/...` → `/1/...`, query kept, `/english/custom/latest/*` → `/1/english/custom/*` in one hop) through the legacy-mapping function from 1.9; grade-aware `back`; subject, game and variant guards from config (D6); landing links; route table rewritten to `/1/...`, old rows become redirect assertions.
2.3 One step: per-grade settings and custom selection (D2, D4) with migration v2 → v3; e2e with pre-seeded v1 and v2 storage; seeding helper per grade.
2.4 Grade selection UX: `/` redirect; `/grades` picker (sky/owl scene); `/[grade]` subject list with badge "🎒 1. třída · změnit" → `/grades`; header subtitle "1. třída · Unit 1 – Škola"; stored grade changes only in the picker (D11); stored grade that no longer exists → picker; empty state for grade 2 (D3).
2.5 E2E for grade flows: first visit → picker → stored → next visit skips picker; change grade; legacy URL does not switch the stored grade; grade 2 empty state; disabled subject URL → grade home; invalid grade → 404; settings and selection independent per grade.
2.6 Docs: `CLAUDE.md` (architecture, rules, checklists "add a grade / subject / game / variant / content"), `README.md` rewritten in English.
Exit: all tests green; grade 2 is filled by content files and config entries only.

### Phase 3: grade 2 content (in scope)

Goal: working English in grade 2 with its own words and all six English games (shared with grade 1, only data differs), and Math in grade 2 with Pyramids and Cauldron up to 100 (D13).

3.1 One step: `static/content/grade-2/english/words.json` with all units (reviewed by the owner first) and its audio. The content tests find the file by glob, so the id rules run before the audio script; the audio script uses the same glob, so a wrongly reused id fails the test instead of overwriting grade-1 audio.
3.2 `grades.ts`: grade 2 gets the English subject with all English games and its content path.
3.3 `grades.ts`: grade 2 gets Math with Pyramids (all variants; max 20 to 100, default 100) and Cauldron (max 20 to 100, default 50; shared content `static/content/shared/cauldron.json`). Generator unit tests run with the grade-2 limits.
3.4 E2E: grade 2 route table rows (category grid, menus, every game loads, one play-through per English game, Pyramid and Cauldron), grade 2 custom selection and settings independent of grade 1; Train and Math Learn URLs in grade 2 redirect to the grade home.
Exit: all tests green; switching between grade 1 and 2 shows each grade's words and math ranges.

Source: Shine Now 2 wordlist (Oxford University Press), units 1 to 8, 84 words (units 1 to 7: 10 words each, unit 8: 14 words). Known content work:
- Emoji for every word (some need a choice: card, dive, hula hoop, skipping rope, trampoline).
- Czech unit names (the wordlist has only "Unit 1" to "Unit 8").
- IPA from the wordlist (British transcription; grade 1 and the dictionary are normalized to the same convention in 1.5).
- Homonyms needing a distinct `id`: `chicken` (unit 6 "kuře" = `chicken`, unit 7 "kuřecí maso" = `chicken-meat`); `cold` ("chladný" = `cold-adj` vs grade 1 "zima" = `cold`) and `hot` ("horký" = `hot-adj` vs grade 1 "horko" = `hot`).
- Audio generation for the new words.

Grade 2 math analysis (numbers to 100, addition and subtraction), decided as D13:
- Pyramids: fits (max already up to 100, addition / subtraction / mixed) after the 3-digit input fix and the tries-fallback fix (1.6); a 64px cell (56px on small screens) holds "100". Grade 2 limits e.g. max 20 to 100, default 100.
- Cauldron: fits (spoons 1/2/5/10, the missing amount = total minus the known ones) after the inclusive-range fix (1.6); an amount near 96 takes about 11 spoon clicks, acceptable. Grade 2 limits e.g. max 20 to 100, default 50.
- Train and Math Learn: built on counting single objects (wagons, dots, max 20); 100 objects are not readable. Usable in grade 2 only as revision to 20, or after a new tens-and-ones visualization (a new variant, not a config change).

## 6. Test strategy summary

| Layer | Tool | Covers |
|---|---|---|
| Static | `svelte-check` (zero warnings), ESLint (incl. import boundary), Prettier | Types, boundaries, style |
| Unit | Vitest (jsdom) | routes, results, word ids, audio keys + files on disk, settings normalize/clamp, storage wrapper, persisted state, migrations, curriculum invariants, content validators on real files, task generators, tts statuses and cancellation, pyramid, scoring |
| E2E | Playwright on `build/` via `sirv --single` | Route table, flows, one play-through per game, navigation race, redirects, 404, grade flows, storage migration |

Determinism: fake `Audio` / speech / recognition settling via microtasks, animations off, answers read from `data-*`, `page.clock` only where time is asserted, fonts local, minimal pre-seeded game sizes. Not covered: MemoryChain touch drag (mouse path only).

## 7. Risks

| Risk | Mitigation |
|---|---|
| Route move breaks a page silently | Route table and play-throughs written before any change |
| Kid loses settings or custom words | Staged, tested migrations that never block startup; e2e with pre-seeded old storage |
| Old bookmarks break | Permanent legacy redirects (query kept) |
| Hosting does not fall back to `index.html` for `/1/...` | Verify the hosting rewrite before release |
| Vite 8 default `build.target` (Chrome 111, Safari 16.4) | Resolved: the app is used only in up-to-date Chromium-based browsers (desktop and Android), so the default target is fine |
| Kit 3 / Vite 8 upgrade regressions | Upgrade split into U.1 to U.3 on top of the characterization suite; facts verified against the Kit 3 migration guide and package sources (review 3) |
| Wrong audio for homonyms or edited translations | Mandatory `id` (D10) + text manifest in the audio script |
| Speech or timers acting after navigation | Status-based speech API, abort signal per game, race test |
| E2E flakiness | Fakes that settle, animations off, no network, no seed dependence |
| Over-generalizing | Registry holds only what menus, guards and settings need |

## 8. Explicitly deferred (with reason)

- Visual splitting of large components (`TrainGame.svelte` 703 lines, `MathLearnGame.svelte`, `SpeechRecognition.svelte`): after 1.3, 1.6 and 1.7 they hold only UI; splitting changes no behavior. Done when a game is next changed.

## 9. Review log

Step numbers in reviews 1 and 2 refer to the numbering at that time.

**Review 1** (3 blockers, 8 important, 9 minor): back target from `load` data; Phase 2 steps made individually green; speech/timer lifecycle step; MemoryChain, duplicate words, TrueFalse decoy, unchecked `mode` fixed in Phase 1; custom selection as keys; typed settings; homonym-safe audio; completing audio stubs, recognition stub, real `build/`, play-throughs; section 2 corrected; simplifications (one migration runner, plain `Map`, no Python mirror test, grade argument in `routes.ts` from the start).

**Review 2** (1 blocker, 8 important, 11 minor):
- Blocker: word identity defined once (then `wordKey`, now the mandatory `id` of D10) and applied before generator extraction (1.1).
- Speech API returns statuses; AbortError and stale handlers fixed; counters removed in favor of one rule.
- Migrations staged (v1→v2 in 1.8, v2→v3 in 2.3), robust against corrupt data and throwing storage.
- Playwright clock not paused in play-throughs; animations off; whole `Audio` faked; minimal pre-seeded settings; answers independent of the seed.
- Per-grade game variants modelled; `minWords`; descriptions depending on primary language.
- Steps that redid work merged: `AppHeader` and `$app/state` inside the consolidation step; English words loaded once; content move merged with the curriculum step.
- Stored grade changes only on explicit choice (D11).
- Added fixes: timer cap, theme `auto`, synchronous game init, results validation, shared medal thresholds, stale picker count, audio text manifest, Vitest environment.

**Grade 2 wordlist check:** word identity made global across grades (shared audio); grade 2 content notes added to Phase 3.

**Owner decisions:** all defaults confirmed; `id` mandatory on every word (no optional field); grade 2 English with words moved into scope (Phase 3).

**Stack check (2026-12-10):** Kit 3, Vite 8, vite-plugin-svelte 7, adapter-static 4 are out; added Phase U (upgrade after the safety net, before the refactor) and D12; TypeScript stays on 6.0.x because of svelte-check and typescript-eslint peer ranges. Grade 2 math decided (D13) and added to Phase 3.

**Target devices (owner, 2026-12-10):** desktop and Android, both Chromium-based browsers. E2E runs on Chromium (desktop + Android viewport); Vite 8 default target is sufficient.

**Review 3** (full plan incl. Kit 3 / Vite 8 facts checked against the migration guide, package sources and `npm view`; 1 blocker, 10 important, 11 minor):
- Blocker: word ids would break stored custom selections; storage and migration runner now come first (1.1), ids and the selection migration are one step (1.2).
- Migration v1 → v2 by `slug(en)`, no fetch in `init`.
- ESLint recommended rules that today's code breaks start as `warn` and are re-enabled by the step that fixes them; `routes.ts` built on `resolve()`.
- Kit 3 corrections: `dynamicCompileOptions` top-level in `sveltekit()`, `$app/environment` → `$app/env`, tsconfig, matchers return value or `undefined`, `ClientInit`.
- Phase U split into U.1 (Kit 2.70 + Vite 8 + TS 6), U.2 (Kit-3-ready code), U.3 (Kit 3); tooling stays in Phase 0; Node 26 LTS set once in 0.1.
- Registry and matchers moved before the English route consolidation.
- Content and audio found by glob; grade-2 content and audio in one step; IPA convention and test; Pyramid tries fallback and Cauldron inclusive range fixed and property-tested; benchmark script covered.
- Minor: full storage key names, data-testid locators, fixture content for the duplicate-word test, per-grade test seeding, one-hop legacy redirects, side-effect-free loads (hover preload), shared cauldron content, `minWords` by distinct texts, `#lib` extensions, `@types/node`.
