# Angličtina hravě — Slovíčka pro děti

Webová hra pro děti (cca 7 let) na učení anglických slovíček s hlasovou výslovností. Slovíčka jsou organizovaná podle lekcí z učebnice (Unit 1–8).

## Herní režimy

- **📖 Učení** — kartičky všech slovíček, kliknutím se přečte česky a pak anglicky
- **🃏 Pexeso** — najdi česko-anglické dvojice, po otočení se karta přečte, po spárování se ukáže emoji
- **🎯 Kvíz** — vyber správný anglický překlad, najetím myší si poslechneš výslovnost před odpovědí

## Tech stack

- **SvelteKit 2** se Svelte 5 (runes)
- **TypeScript**
- **Web Speech API** pro TTS (automatický výběr nejkvalitnějšího hlasu)
- **Static adapter** — výstup je čisté SPA, nasaditelné kamkoliv

## Spuštění

```bash
npm install
npm run dev
```

Hra běží na `http://localhost:5173/anglictina`.

## Build

```bash
npm run build
npm run preview
```

Výstup je ve složce `build/`. Pro nasazení na server je potřeba směrovat všechny neznámé routy na `200.html` (SPA fallback).

## Routy

Aplikace je navržena tak, aby pod jedním projektem mohlo být více nezávislých aplikací. Angličtina žije pod `/anglictina/`.

| URL | Stránka |
|---|---|
| `/` | Redirect na `/anglictina` |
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
    +page.svelte            # Redirect na /anglictina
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
      tts.ts                # Web Speech API wrapper
    stores/
      game.ts               # Svelte store — kategorie, appUrl() helper
    styles/
      global.css            # CSS proměnné, reset, sdílené animace
    utils.ts                # shuffle(), delay()
static/
  words.json                # Editovatelná slovíčka
```

## TTS / Výslovnost

Hra používá Web Speech API. Kvalita závisí na prohlížeči:

- **Edge** — nejlepší (Microsoft Natural hlasy, např. Antonín pro CZ, William pro EN)
- **Chrome** — Google hlasy, slušná kvalita
- **Safari** — Apple hlasy
- **Firefox/Linux** — obvykle jen eSpeak, robotický

Hra automaticky vybírá nejkvalitnější dostupný hlas. Informace o vybraném hlasu se zobrazí na úvodní obrazovce.

## Přidání další aplikace

Projekt je připravený na rozšíření o další aplikace (např. `/matematika`):

1. Vytvoř `src/routes/matematika/+layout.svelte` s vlastním headerem
2. Přidej stránky pod `src/routes/matematika/`
3. Uprav root `src/routes/+page.svelte` na rozcestník místo redirectu
