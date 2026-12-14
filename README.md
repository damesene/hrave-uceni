# Hravé učení

A web game for children (about 7 years old) to learn English vocabulary and practise math, with spoken pronunciation. Content is organized by school grade (třída); the UI is Czech.

## Subjects and games

- **English** (by textbook unit, or a custom word selection): Learn (cards read aloud), Pexeso (find Czech-English pairs), Quiz, True/False, Memory Chain, Speech (say the word).
- **Math**: Learn (addition, subtraction), Pyramids, Cauldron, Train, Příklady (grade 2).
- **Prvouka** (the world around us): Kolik je hodin? (What time is it?) on a digital or an analog clock: set the clock to a time given in Czech words, or write the time shown.

Which subjects, games and variants a grade has is configured in `src/lib/curriculum/grades.ts`. Grade 1 has every game except Příklady; grade 2 has English with its own words (Shine Now 2), Math with Pyramids and Cauldron up to 100 and Příklady, and Prvouka with the clock. A grade without subjects shows "Zatím tu nic není".

## Tech stack

- SvelteKit 3 with Svelte 5 (runes), Vite 8, TypeScript 6
- Node 26 and pnpm
- Vitest and Playwright
- Pre-generated TTS audio (Edge TTS) with a Web Speech API fallback
- Feedback sound effects synthesized with Web Audio (no files)
- Static adapter: the output is a plain SPA that can be hosted anywhere

## Getting started

```bash
pnpm install
pnpm dev        # http://localhost:5173
pnpm dev:https  # https on the network (self-signed, the browser warns once); the Speech game needs it on phones
```

The first visit opens the grade picker; the chosen grade is remembered.

## Optional accounts

A child may log in to have games recorded (Cloudflare Pages Functions and R2, free plan). Playing without an account is unchanged and makes no request. Setup, the owner's scripts (`pnpm user:add`, `data:pull`, ...) and local testing: [docs/accounts-setup.md](docs/accounts-setup.md); the design: [docs/plans/accounts.md](docs/plans/accounts.md).

## Build

```bash
pnpm build
pnpm preview
```

The output is in `build/`. The server must send every unknown path to `index.html` (SPA fallback).

## Checks

```bash
pnpm exec playwright install chromium   # once, for the e2e tests
pnpm verify     # type checks (app and scripts), lint, unit tests, e2e tests (CI runs the same in parallel jobs, one e2e job per domain)
```

## Routes

URL segments are English, UI text is Czech. Everything lives under a grade.

| URL | Page |
|---|---|
| `/` | Redirects to the chosen grade, or to the grade picker on the first visit |
| `/grades` | Grade picker (the only place the chosen grade changes) |
| `/login` | Optional login (accounts) |
| `/1/me` | "Můj pokrok" of a logged-in child |
| `/1` | Subjects of the grade |
| `/1/english` | Category list |
| `/1/english/[wordSet]` | Game menu of a category (`custom` = the last custom selection) |
| `/1/english/[wordSet]/learn`, `pexeso`, `quiz`, `truefalse`, `chain`, `speech` | Games |
| `/1/english/[wordSet]/results?correct=N&total=M&game=G` | Results (with `game`, also "play again") |
| `/1/english/custom/select` | Custom word picker |
| `/1/math`, `/1/math/learn/addition`, `/1/math/pyramids/mixed`, `/1/math/cauldron/play`, `/1/math/train/play` | Math |
| `/2/math/problems`, `/2/math/problems/play` | Math: Příklady (grade 2) |
| `/2/world`, `/2/world/clock`, `/2/world/clock/digital`, `/2/world/clock/analog` | Prvouka: menu, clock settings, the two clocks |

An unknown address shows the 404 page. A subject, game or variant the grade does not have redirects to the grade's page. Old addresses without a grade (`/english/...`, `/math/...`, `/english/custom/latest/...`) redirect to `/1/...`.

## Content

Content is fetched at runtime from `static/content/` (`build/content/` after a build), so it can be edited without rebuilding. It is validated on load; an invalid file shows an error page.

- `grade-1/english/words.json`, `grade-2/english/words.json`: English categories and words per grade
- `shared/dictionary.json`, `shared/cauldron.json`, `shared/train-incidents.json`: Speech dictionary, Cauldron and Train content

### Adding a category

Add an object to the array in `words.json`. Every word needs a unique `id` (lowercase letters, digits and hyphens; homonyms get a suffix such as `cold-adj`), `en`, `cz`, `emoji` and a British `ipa`:

```json
{
  "id": "unit9",
  "name": "Unit 9 – Oblečení",
  "icon": "👕",
  "words": [{ "id": "shirt", "en": "shirt", "cz": "košile", "emoji": "👕", "ipa": "ʃɜːt" }]
}
```

The category `id` is used in the URL (`/1/english/unit9`); `custom` is reserved. Then generate the audio (below).

## Speech

1. **Pre-generated audio** (primary): `static/audio/words/{id}_en.mp3` and `{id}_cs.mp3` for words. Voices: en-GB-SoniaNeural and cs-CZ-VlastaNeural.
2. **Web Speech API** (fallback): used when a file is missing or fails to play; the best available voice is picked. Phrases made at run time (the clock's time in words) use Web Speech only.

Feedback (right, wrong, game finished) is not spoken: `src/lib/audio/effects.ts` synthesizes short sound effects with Web Audio.

### Generating audio

```bash
pip install edge-tts pydub audioop-lts   # plus ffmpeg and ffprobe on PATH
python scripts/generate-audio.py --dry-run
python scripts/generate-audio.py
```

The script reads every `words.json` under `static/` and trims silence. `static/audio/manifest.json` records what each file says: missing files and changed texts are generated, files of removed words are deleted. Delete a file to regenerate it.

## Project structure

```
src/
  params.ts                  # URL matchers (other values are a 404)
  hooks.client.ts            # storage migrations before the app starts
  routes/
    +page.ts                 # / → chosen grade or the picker
    grades/                  # grade picker
    english/, math/          # old URLs without a grade → /1/...
    [grade=grade]/
      +page.svelte           # subjects of the grade
      english/               # categories, [wordSet] menu, games, results, custom/select
      math/                  # menu, learn, pyramids, cauldron, train, problems
      world/                 # Prvouka: menu, clock/ (settings), clock/[type] (digital, analog)
  lib/
    components/              # Svelte components (games take props and callbacks, never navigate)
    content/                 # content types, validation, loading
    curriculum/              # game registry, settings, grades
    games/                   # pure round generators (English, math, world clock)
    state/                   # storage, migrations, settings, selection, grade, timer, theme
    data/                    # scoring, done-screen summaries
    icons/                   # drawn icon set (subjects, games, variants) and text as paths
    owl/                     # owl guide: poses, slots, subject props and medal reactions
    styles/                  # global.css: design tokens, themes, buttons, subject accents
    speech/, audio/          # TTS, audio file names, sound effects
    routes.ts                # every URL, built with resolve()
static/
  content/                   # editable content
  audio/                     # generated speech
  fonts/                     # self-hosted Baloo 2 and Nunito (OFL)
scripts/
  generate-audio.py
  text-paths.py              # text in drawings as Baloo 2 outline paths
e2e/                         # Playwright helpers; tests in english/, math/, world/, app/ (one CI job each)
docs/plans/                  # design plans
```

`CLAUDE.md` describes the architecture and has checklists for adding a grade, subject, game, variant or content.
