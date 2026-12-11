# Angličtina hravě — Slovíčka pro děti

Webová hra pro děti (cca 7 let) na učení anglických slovíček s hlasovou výslovností. Slovíčka jsou organizovaná podle lekcí z učebnice (Unit 1–8).

## Herní režimy

- **📖 Učení** — kartičky všech slovíček, kliknutím se přečte česky a pak anglicky
- **🃏 Pexeso** — najdi česko-anglické dvojice, po otočení se karta přečte, po spárování se ukáže emoji
- **🎯 Kvíz** — vyber správný anglický překlad, najetím myší si poslechneš výslovnost před odpovědí

## Tech stack

- **SvelteKit 3** se Svelte 5 (runes), Vite 8
- **TypeScript 6**
- **Node 26** a **pnpm**
- **Vitest** a **Playwright** (`pnpm verify`)
- **Pre-generated TTS audio** (Edge TTS) s Web Speech API fallbackem
- **Static adapter** — výstup je čisté SPA, nasaditelné kamkoliv

## Spuštění

```bash
pnpm install
pnpm dev
```

Hra běží na `http://localhost:5173/anglictina`.

## Build

```bash
pnpm build
pnpm preview
```

Výstup je ve složce `build/`. Pro nasazení na server je potřeba směrovat všechny neznámé routy na `index.html` (SPA fallback).

## Routy

Aplikace je navržena tak, aby pod jedním projektem mohlo být více nezávislých aplikací. Angličtina žije pod `/anglictina/`.

| URL | Stránka |
|---|---|
| `/` | Rozcestník — výběr aplikace |
| `/anglictina` | Výběr kategorie |
| `/anglictina/[categoryId]` | Výběr herního režimu |
| `/anglictina/[categoryId]/uceni` | Učení — kartičky |
| `/anglictina/[categoryId]/kviz` | Kvíz |
| `/anglictina/[categoryId]/pexeso` | Pexeso |
| `/anglictina/[categoryId]/vysledky?correct=N&total=M` | Výsledky |

## Slovíčka

Slovíčka se načítají z `static/words.json`. Po buildu je soubor v `build/words.json` a lze ho editovat bez recompilace.

### Přidání nové kategorie

Přidej objekt do pole v `words.json`:

```json
{
  "id": "unit9",
  "name": "Unit 9 – Oblečení",
  "icon": "👕",
  "words": [
    { "en": "shirt", "cz": "košile", "emoji": "👕", "hint": "Nosíš ji na sobě" },
    ...
  ]
}
```

Pole `id` se použije v URL (`/anglictina/unit9`). Fallback data v `src/lib/data/words.ts` se použijí pouze pokud `words.json` nejde načíst.

## Struktura projektu

```
src/
  routes/
    +layout.svelte          # Root layout — globální CSS (sdílený pro budoucí apps)
    +layout.ts              # SPA config (ssr: false)
    +page.svelte            # Rozcestník — výběr aplikace
    anglictina/
      +layout.svelte        # Angličtina layout — header, načtení kategorií
      +page.svelte          # Výběr kategorie
      [categoryId]/
        +page.svelte        # Výběr herního režimu
        uceni/+page.svelte  # Učení
        kviz/+page.svelte   # Kvíz
        pexeso/+page.svelte # Pexeso
        vysledky/+page.svelte # Výsledky (score v query params)
  lib/
    components/             # Svelte komponenty
      BackButton            # Tlačítko zpět
      CategoryGrid          # Výběr kategorie
      Confetti              # Konfety efekt při výhře
      GameMenu              # Výběr herního režimu
      Learn                 # Režim učení — kartičky
      Pexeso                # Režim pexeso
      ProgressBar           # Sdílený progress bar
      Quiz                  # Režim kvíz
      Results               # Obrazovka výsledků
      ScoreBar              # Sdílený score bar
      SoundButton           # Tlačítko přehrání zvuku
    data/
      words.ts              # Typy, fallback data, loadCategories()
    speech/
      tts.ts                # TTS — audio soubory + Web Speech API fallback
    stores/
      game.ts               # Svelte store — kategorie, appUrl() helper
    styles/
      global.css            # CSS proměnné, reset, sdílené animace
    utils.ts                # shuffle(), delay()
static/
  words.json                # Editovatelná slovíčka
  audio/
    words/                  # TTS audio pro slovíčka ({word}-en.mp3, {word}-cs.mp3)
    system/                 # TTS audio pro UI fráze ({id}.mp3)
scripts/
  generate-audio.py         # Generátor TTS audio souborů
```

## TTS / Výslovnost

Hra používá dvoustupňový TTS systém:

### 1. Pre-generated audio (primární)

- Slovíčka: `static/audio/words/{anglické_slovo}-en.mp3` a `{anglické_slovo}-cs.mp3`
- Systémové zvuky (UI fráze): `static/audio/system/{id}.mp3`
- Víceslovné výrazy používají podtržítko: `pencil_case-en.mp3`

- **EN hlas:** en-GB-SoniaNeural (britská angličtina, příjemný ženský hlas)
- **CS hlas:** cs-CZ-VlastaNeural

#### Generování audio souborů

```bash
pip install edge-tts pydub audioop-lts   # + ffmpeg na PATH
python scripts/generate-audio.py
```

Skript přečte `static/words.json`, vygeneruje EN a CS mp3 pro každé slovíčko do `static/audio/words/` a systémové zvuky do `static/audio/system/`. Ořízne ticho na začátku/konci. Existující soubory přeskočí — pro přegenerování smaž konkrétní soubor.

### 2. Web Speech API (fallback)

Použije se když audio soubor neexistuje nebo přehrání selže. Kvalita závisí na prohlížeči — hra automaticky vybírá nejkvalitnější dostupný hlas.

## Přidání další aplikace

Projekt je připravený na rozšíření o další aplikace (např. `/matematika`):

1. Vytvoř `src/routes/matematika/+layout.svelte` s vlastním headerem
2. Přidej stránky pod `src/routes/matematika/`
3. Přidej kartu na root `src/routes/+page.svelte` (rozcestník)
