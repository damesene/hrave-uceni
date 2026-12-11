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

Hra běží na `http://localhost:5173/english`.

## Build

```bash
pnpm build
pnpm preview
```

Výstup je ve složce `build/`. Pro nasazení na server je potřeba směrovat všechny neznámé routy na `index.html` (SPA fallback).

## Routy

Pod jedním projektem žijí dva předměty: angličtina (`/english`) a matematika (`/math`). Cesty jsou anglicky, texty česky.

| URL | Stránka |
|---|---|
| `/` | Rozcestník: výběr předmětu |
| `/english` | Výběr kategorie |
| `/english/[wordSet]` | Menu her kategorie (`custom` = poslední vlastní výběr) |
| `/english/[wordSet]/learn`, `pexeso`, `quiz`, `truefalse`, `chain`, `speech` | Hry |
| `/english/[wordSet]/results?correct=N&total=M` | Výsledky |
| `/english/custom/select` | Výběr vlastních slovíček |
| `/math`, `/math/learn/addition`, `/math/pyramids/mixed`, `/math/cauldron/play`, `/math/train/play` | Matematika |

Neznámá adresa ukáže stránku 404. Staré adresy `/english/custom/latest/...` přesměrují na `/english/custom/...`.

## Slovíčka

Slovíčka se načítají z `static/content/grade-1/english/words.json`. Po buildu je soubor v `build/content/grade-1/english/words.json` a lze ho editovat bez recompilace. Aplikace ho při načtení zkontroluje; poškozený soubor ukáže chybovou stránku.

### Přidání nové kategorie

Přidej objekt do pole v `words.json` (každé slovo potřebuje `id`, `en`, `cz`, `emoji` a britskou `ipa`):

```json
{
  "id": "unit9",
  "name": "Unit 9 – Oblečení",
  "icon": "👕",
  "words": [
    { "id": "shirt", "en": "shirt", "cz": "košile", "emoji": "👕", "ipa": "ʃɜːt" },
    ...
  ]
}
```

Pole `id` kategorie se použije v URL (`/english/unit9`).

## Struktura projektu

```
src/
  routes/
    +layout.svelte          # Root layout — globální CSS (sdílený pro budoucí apps)
    +layout.ts              # SPA config (ssr: false)
    +page.svelte            # Rozcestník — výběr aplikace
    +error.svelte           # 404 a chyba načtení obsahu
    english/
      +layout.svelte        # Hlavička angličtiny
      +layout.ts            # Načtení slovíček
      +page.svelte          # Výběr kategorie
      [wordSet]/            # Menu her, [game=englishGame] (všechny hry), výsledky
      custom/select/        # Výběr vlastních slovíček
      custom/latest/        # Staré adresy, přesměrování
    math/
      +page.svelte          # Menu matematiky
      learn/[type=arithmeticKind]/   # Učení: sčítání, odčítání
      pyramids/[type=pyramidKind]/   # Pyramidy: sčítání, odčítání, mix
      cauldron/, train/     # Kotlík a vlak (menu + play)
  params.ts                 # Povolené hodnoty v URL (jiné → 404)
  lib/
    components/             # Svelte komponenty
      BackButton            # Tlačítko zpět
      CategoryGrid          # Výběr kategorie
      Confetti              # Konfety efekt při výhře
      GameMenu              # Výběr herního režimu
      MenuCard              # Karta menu (odkaz, případně zakázaná)
      Learn                 # Režim učení — kartičky
      Pexeso                # Režim pexeso
      ProgressBar           # Sdílený progress bar
      Quiz                  # Režim kvíz
      Results               # Obrazovka výsledků
      ScoreBar              # Sdílený score bar
      SoundButton           # Tlačítko přehrání zvuku
    content/
      types.ts              # Typy obsahu (slovo, kategorie, kotlík, vláček, slovník)
      validate.ts           # Kontrola obsahu při načtení
      load.ts               # loadContent() pro load funkce
      paths.ts              # Cesty k obsahu ve static/
    curriculum/
      games.ts              # Registr her a předmětů (názvy, ikony, minWords)
      settings.ts           # Nastavení her a jejich meze
    data/
      scoring.ts, sounds.ts # Bodování, systémové zvuky
    games/
      english/              # Výběr slov do kola, možnosti kvízu, pexeso, porovnání řeči
      math/                 # Pyramidy, příklady, kotlík, vláček
    state/                  # Úložiště, migrace, nastavení, výběr slov, časovač, téma
    lifecycle.ts            # Zrušení řeči a časovačů při odchodu ze hry
    speech/
      tts.ts                # TTS: audio soubory + Web Speech API fallback
    stores/
      game.ts               # Jazyk karet
    styles/
      global.css            # CSS proměnné, reset, sdílené animace
    routes.ts               # Všechny URL přes resolve()
    results.ts              # Výsledek hry v URL
    utils.ts                # shuffle(), pick(), delay(), after()
static/
  content/                  # Editovatelný obsah (slovíčka, kotlík, vláček, slovník)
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
pip install edge-tts pydub audioop-lts   # + ffmpeg a ffprobe na PATH
python scripts/generate-audio.py
```

Skript najde všechny `words.json` ve `static/`, vygeneruje EN a CS mp3 pro každé slovíčko do `static/audio/words/` (název = id slovíčka, např. `pencil-case_en.mp3`) a systémové zvuky do `static/audio/system/`. Ořízne ticho na začátku/konci. `static/audio/manifest.json` si pamatuje, co který soubor říká: chybějící soubor nebo změněný text vygeneruje znovu, ostatní přeskočí, soubory odebraných slovíček smaže. `--dry-run` jen vypíše, co by udělal. Pro přegenerování smaž konkrétní soubor.

### 2. Web Speech API (fallback)

Použije se když audio soubor neexistuje nebo přehrání selže. Kvalita závisí na prohlížeči — hra automaticky vybírá nejkvalitnější dostupný hlas.

## Přidání dalšího předmětu

1. Přidej předmět do `SUBJECTS` a jeho hry do registru v `src/lib/curriculum/games.ts` (rozcestník se vykreslí sám)
2. Vytvoř `src/routes/<predmet>/+layout.svelte` se `SubjectShell` a `+layout.ts` s `back` a `subtitle`
3. Přidej stránky pod `src/routes/<predmet>/` a jejich URL do `src/lib/routes.ts`
