# Plan: optional accounts, progress, practice and acorns

Status: **F0 (local part) and F1 to F5 implemented** on branches `feature/accounts`, `feature/accounts-f2`, `feature/accounts-f3`, `feature/accounts-f4` and `feature/accounts-f5`, and the owl's nest and shop as a standalone mini-game on `feature/accounts-nest` (see Nest), all merged together on `feature/accounts-all` (not deployed; the Cloudflare checks of F0 wait for the owner, see docs/accounts-setup.md). **F6 next** (acorns, wiring the nest to the account). Implementation goes phase by phase on the owner's explicit command, each phase its own branch and PR. Decisions by the owner are marked *(owner)*; the rest are the recommended defaults the owner accepted.

## Goals

- Playing without an account stays exactly as today. Login is optional, small and hidden; the app never asks for it and hides nothing behind it.
- A logged-in child keeps a history per grade, sees their progress, practises what they get wrong, collects acorns and spends them. More motivation to do what is hard and to try new things.
- A parent sees what went wrong, when and how much the child played.
- **No pressure:** no daily streaks, hearts, countdowns, limited-time offers, notifications, leaderboards or real money. Nothing is ever lost for not playing.
- **Free to run** *(owner)*: Cloudflare free plan only. If something cannot be done free, stop and tell the owner before building it.

## Decisions

| # | Decision |
|---|---|
| A1 | **Hosting** *(owner)*: Cloudflare only. Web stays on Pages; the API is Pages Functions in `functions/api/` (same origin, so the session cookie works in Safari too); data is JSON files in **R2**. If R2 asks for a payment card, the owner adds it; nothing may be charged *(owner)*. The setup guide turns on usage alerts. PR previews get their own R2 bucket and never see the children's data. |
| A2 | **Few requests** *(owner)*: the API is called only to store or load what must live on the server; everything else is computed in the browser. Not logged in: zero requests. `_routes.json` sends only `/api/*` to Functions. Progress loads once per app start (one request for profile, progress, acorns and nest, cached in `appStorage`). Results go in batches: at the end of a game at most every 2 minutes, and on page hide (`sendBeacon`), never during a game. Daily challenges are computed in the browser from the date and progress (deterministic). A shop purchase is one request; outfit changes ride with the next batch. The parent view loads history on demand, a month at a time. Budget: under 10 requests per child per day. Guards: a unit test that menu and game navigation calls no API, an e2e test counting at most one `/api` request per game. |
| A3 | **Accounts**: one account per child; a login name without diacritics (`anicka`) and a display name ("Anička"). Created by scripts, no registration in the UI: `pnpm user:add anicka --name "Anička" --grade 2`, `user:passwd`, `user:remove` (via `wrangler`; the password is hashed on the owner's machine). Other fields can be edited in `user.json`. |
| A4 | **Passwords and sessions**: PBKDF2-SHA256 with a random salt and as many iterations as fit the free plan's 10 ms CPU with margin (measured in F0). The session is a signed cookie (HMAC key in Cloudflare settings, httpOnly, Secure, SameSite=Lax, 60 days); nothing is stored per session. "Log out everywhere": bump `sessionVersion` in `user.json`. A short delay after 5 failed logins. No e-mail or personal data beyond the nickname. |
| A5 | **Parent view** *(owner)*: inside the child's account behind an optional 4-digit PIN (hashed in `user.json`). |
| A6 | **Login in the UI**: only a small round button in a corner of the grade page (`/[grade]`), its name "Přihlásit" for screen readers. `/login`: name, password, "Zůstat přihlášený" (on), "Hrát bez přihlášení". Logged in, the grade page shows the avatar and name, linking to "Můj pokrok"; logout is at its foot. |
| A7 | **Offline**: results queue in the browser and are sent when possible; a game never waits for the server. If the API fails, the child notices nothing; "Můj pokrok" shows "Ukládá se později". |
| A8 | **Anonymous play keeps no history** (as today). |
| A9 | **Items**: every learnable thing has a stable key. English `en:<word id>:<direction>` (`en:jacket:cs-en`), math facts `math:7+8`, `math:15-9` (Pyramid cells count as their facts), clock `clock:<variant>:<direction>:<kind>` (`clock:analog:to-words:quarter`). Games report answers per item through one shared function `recordAnswer(item, right)` (a no-op when logged out), first try only; a guard test fails on a judged game that reports none. Learn and Pexeso record "practised" only and do not change mastery. |
| A10 | **Mastery**: a level 0 to 4 per item. Right: one up (max 4). Wrong: two down (min 1 once ever right). 0 not played, 1 "nejde mi", 2 to 3 "učím se", 4 "umím". An item at 4 not seen for 14 days drops to 3 ("připomenout"). Children and parents see words, never numbers. Tuned later on real data. |
| A11 | **Stars on cards**: game cards show the best result in the grade as 0 to 3 drawn stars (as in `GameDone`); unit cards a small bar "umím 6 z 10". Nothing changes when logged out. (F2: per word set for English, see F2 notes.) |
| A12 | **"Můj pokrok"** (`/[grade]/me`): greeting and the owl; three tiles: 🎯 "Procvičit, co mi nejde" (count waiting, the main button), ✨ "Něco nového" (a unit or game not yet played or the least advanced), 📒 "Moje album"; per subject "umím 42 slovíček, učím se 15" in words and a bar, no percentages; "Tento týden" positive only, never compared with last week. |
| A13 | **Practice**: a round of 10 items, about 6 "nejde mi / připomenout", 3 "učím se", 1 "umím" (so it is never all failure), played as a known game: English as Quiz, math as Příklady, the clock as the clock. The end is `GameDone` plus "Zlepšila ses ve 4 věcech" with the stickers that moved. Nothing waiting: "Všechno ti jde! 🎉 Zkus něco nového". |
| A14 | **Album**: a page per unit (English), per range (math), per kind (clock); each item a sticker: grey not played, outlined learning, full colour known. "Odvážlivec" 🦁 sticker for an item that went from "nejde mi" to "umím". Stickers never disappear; a known item due again keeps its colour with a small 🔁. |
| A15 | **Tone**: never "neumíš", "chyba", "prohrála jsi"; always "tohle ještě trénujeme", "zkusíme znovu". The owl may offer "Tohle ti minule nešlo. Zkusíme to?" on the progress page only, never during a game. |
| A16 | **Acorns 🌰**: 2 for a right answer on an item "učím se" or "nejde mi", 1 on an item "umím", 3 per finished game, 10 per Odvážlivec, 10 to 20 per challenge. Never lost, never expire, never taken for a mistake. After 30 minutes of play in a day they come at half rate, nothing is blocked *(owner)*. |
| A17 | **Daily challenges**: three offered each day, from what the child gets wrong and has not tried ("Procvič 5 slovíček, která ti nejdou", "Zahraj si hru, kterou jsi ještě nehrála"). Optional; an unfinished one costs nothing and the next day brings new ones; nothing extra for consecutive days. A finished one gives acorns and a sticker. **Weekly owl trip** *(owner)*: 5 challenges any time in a week bring a picture for the album; no deadline, a missed week costs nothing. |
| A18 | **Owl nest and shop**: the child dresses their owl (hat, scarf, glasses, bow, backpack, crown, wizard hat) and decorates the nest (lantern, flower, bookshelf, pillow, garland, the nest's sky); the dressed owl then appears across the app (menus, `GameDone`, progress). Items are SVG props like `src/lib/owl/props/`. Fixed prices shown up front, never changed, no sales, no random boxes, never real money; bought items stay forever and can be taken off and on for free; the catalogue unlocks by playing (the wizard hat after 20 known words). The first item is affordable after a game or two, the next ones every 2 to 4 games. |
| A19 | **Parent view** (`/[grade]/me/parent`): the last 30 days (days played as dots, time, games); what goes wrong (word, direction, right and wrong counts, last seen, 🔊; math patterns such as "odčítání přes desítku: 6 z 9 chyb"; clock kinds); game history with the wrong answers given; known words per week; acorns earned and spent; "Vytisknout seznam na procvičení". The parent may mark an item known, reset an item, and add acorns with a note *(owner)*. |
| A20 | **History is kept forever**; removing months is manual. |

## Data (R2)

Buckets `hrave-uceni-data` (production) and `hrave-uceni-preview` (previews):

```
README.md              format notes: what lives where and what may be edited
users.json             accounts: login name -> folder, active
users/
  anicka/
    user.json          display name, avatar, grade, password hash and salt, PIN hash, sessionVersion
    nest.json          owned items, what the owl wears, decorations (shared by all grades)
    grade-2/
      progress.json    item levels, best results, stickers, acorns, challenges (rebuildable from history)
      history/
        index.json     the days that have a file (the scripts read it: R2 cannot be listed through wrangler)
        2026-12-13.json  every game of the day (UTC) with its answers and acorn changes
```

- One folder per child: delete or back up a child by deleting or downloading the folder.
- History by day, so a results request reads and writes one small file however long the month (CPU, F1 review); the parent view reads a month as up to 31 files on demand.
- progress.json holds at most 5,000 items (`MAX_ITEMS`; a grade has about 2,000); answers to further new items stay in history only. Items use short field names (`l`, `r`, `w`, `p`, `t`, and `s` the album sticker since F5), described in the bucket's README.md.
- `progress.json` can be rebuilt from history at any time (`pnpm user:rebuild anicka`), so a hand edit never breaks anything for good.
- Every file is written whole, indented, with each object of plain values (an item, an answer) on one compact line; concurrent writes (two devices) use R2 conditional writes (etag) and retry.
- The API reads files on every request (no cache a hand edit could miss); an invalid file affects only that user and is logged.
- Every file has `"version": 1` for later migrations.
- Owner tools: the Cloudflare dashboard, and `pnpm data:pull` (all data to a local folder with the same layout), `pnpm data:push <path>` (validates JSON first), `pnpm data:backup` (a dated local copy; R2 keeps no versions).

## Code

- `functions/api/`: `POST /api/login`, `POST /api/logout`, `GET /api/progress/:grade` (everything for the app start), `POST /api/results` (a batch: games, answers, outfit changes), `POST /api/shop/buy`, `GET /api/parent/:grade` (PIN, history by month).
- `src/lib/progress/`: pure shared logic (levels, practice choice, stickers, acorns, challenges) with unit tests; the browser and Functions run the same code, the browser updates its cache at once and the server stores the same result.
- App: an `account` state, the results queue in `appStorage`, `recordAnswer()`; nothing changes for logged-out play.
- Tests: unit tests for the logic and the API (R2 replaced by an in-memory store); e2e with a fake API (Playwright `route`), so CI needs no Cloudflare; the request-budget guards (A2); the item-reporting guard (A9).
- One-time setup in the README: create both buckets, bind them to the Pages project (production, preview), set the cookie key, turn on usage alerts.

## Phases

| Phase | Content |
|---|---|
| F0 | Spike on Cloudflare: PBKDF2 within 10 ms CPU on the free plan, R2 without charges. Stop and report if either fails. |
| F1 | Functions and R2, account scripts, login and logout, the results queue, recording games and items. |
| F2 | Stars on cards, "Můj pokrok" (without practice and album). |
| F3 | Parent view. |
| F4 | "Procvičit, co mi nejde". |
| F5 | Album, Odvážlivec, "Něco nového". |
| F6 | Acorns, daily challenges, weekly owl trip, nest and shop (a first set of about 12 items). |

## F0 results (local, 2026-12-13)

`pnpm bench:pbkdf2` (`scripts/bench-pbkdf2.ts`) derives PBKDF2-SHA256 keys (Web Crypto, 256 bits, 16-byte salt) in workerd run by Miniflare 5.20261208 (the runtime of Workers, on this machine) and in Node 26 for comparison. Time per derivation, median of 5 rounds of 20, on an Intel i3-9100 (3.6 GHz):

| Iterations | workerd | Node |
|---|---|---|
| 10,000 | 3.4 ms | 3.9 ms |
| 20,000 | 6.7 ms | 7.8 ms |
| 50,000 | 16.6 ms | 19.1 ms |
| 100,000 | 33.0 ms | 38.1 ms |

- **Chosen: 10,000 iterations** (about 3.4 ms, a third of the free plan's 10 ms CPU; 20,000 would leave too little for the rest of the login on slower hardware). The count is stored with each hash (`password.iterations` in `user.json`), so it can be raised later without breaking existing passwords. 10,000 is far below OWASP's advice for PBKDF2; the login delay after 5 failed attempts and keeping `user.json` private carry the rest.
- Local workerd accepted 100,001 iterations, so the 100,000 cap of production Workers is not visible locally; it does not matter at 10,000.
- Not checkable here (no Cloudflare account): real CPU time on Cloudflare and whether R2 asks for a payment card. Both are steps in `docs/accounts-setup.md`; stop and report if either fails.

## F1 notes

- Login: the response is the profile only; the app then loads the progress (`GET /api/progress/:grade`), two requests in all. The cookie (`hu_session`, `Path=/api`) holds the user's folder, `sessionVersion` and its end; without "Zůstat přihlášený" it is a browser-session cookie whose payload ends after 24 hours.
- Login throttling: each attempt is claimed in `user.json` before the password is checked (`failedLogins` + 1 and `lastAttempt`, a conditional write on the etag); a lost race answers 429 without deriving, so parallel guesses take turns, one derivation each. From 5 failures, the next attempt waits until 30 s after the last one (so a griefer can delay a child 30 s at a time, accepted). Failures are forgotten 15 minutes after the last attempt; a success resets them.
- Unknown names answer like a wrong password (401, the same message, after a dummy derivation) and write nothing. **Accepted risk**: only a real name can get the 429 after 5 failures, and its claim write may make its answers measurably slower, so a patient attacker can tell whether a name exists. Names are children's nicknames, not secrets; counting unknown names would mean a file per random name.
- Every POST (login, logout, results) must carry `Origin` equal to the site's own origin, else 403 (CSRF; `sendBeacon` sends Origin).
- Results: times outside the window (more than 366 days back, or more than 5 minutes ahead of the server) become the server's receive time, never a rejection, so a wrong device clock (3 days ahead, year 2000) cannot block the queue. A batch that is not one answers 422 and the app drops it (with a console warning); 401 logs out; 429, 5xx and network errors keep it for later. At most 300 answers per batch (the app cuts batches at that). The response is only the last stored batch ids (`applied`); the app applies the batch to its cached progress with the same `applyToProgress`.
- Deactivating (`pnpm user:deactivate`) and removing a user raise `sessionVersion`, so a logged-in device is logged out at its next request; `user:add` starts it at the current time in seconds, so a removed name added again never accepts an old cookie. Editing `active` by hand needs `sessionVersion` raised too.
- Two tabs share the results queue: every change reads the stored queue again and writes it at once, so neither tab writes over the other's games.
- Only games played in the account's grade are recorded (the API writes to the grade in user.json); a game in another grade is not sent.
- A10 (owner decision after review): a first answer sets the level, right to 2 ("učím se"), wrong to 1 ("nejde mi"); after that right is one up, wrong two down, never below 1.
- Items: English directions `cs-en`, `en-cs` and `say` (Speech); Cauldron and Train count as subtraction facts (`math:12-5`); clock kinds `hour`, `half`, `quarter`, `five`.
- R2 has no listing through wrangler 4 (`wrangler r2 object` has only `get`, `put` and `delete`; checked with wrangler 4.173). The Cloudflare REST API can list objects, but the scripts would need an API token beside `wrangler login`. So the API keeps `history/index.json` per grade, written before a day file whenever a batch has a new day (one extra read per results request, a write only on a new day); the scripts read it, and without one probe every day since the account was created.
- CPU of the worst realistic `POST /api/results` (`pnpm bench:results`: 2,000 items in progress.json (139 KB), 40 games already that day (71 KB), the real handler on an in-memory bucket, i3-9100; median of 7 rounds of 50): **3.1 ms in workerd for one game** (3.8 ms in Node), 3.7 ms for 10 games at once (after a day offline). Before the review (history per month, pretty-printing with spaces) the same day measured 6.1 ms; most of the rest is `JSON.parse` of progress.json (about 1 ms). Storage time is not CPU and is not counted.

## F2 notes

- No request of its own: the cards and "Můj pokrok" read the progress loaded at the app start with the games not sent yet applied in the browser (`account.shown`), so stars follow a game at once, also when its send fails.
- Stars on a card are the best result's stars as the done screen showed them (gold 3, silver 2, bronze 1; time-scored games by their time tiers). English games record their word set as the variant (`english:quiz:unit1`), so each unit's game cards have their own stars; best results recorded in F1 without a word set are not shown. A section card (Math Learn, Pyramids' choice, the clock) shows the best of its variants. English Learn and the Pyramid end without stars, so their cards show none. Not played yet: three empty stars, as the done screen draws what is left.
- A word is "umím" when every direction it was played in is at level 4 (the lowest level of its played directions decides), so one direction known is enough until the other is played. A unit card shows "umím 6 z 10" with a bar once a word of it is known (no "umím 0").
- progress.json has a new `recent` list (added without a version change: a file without it reads as none; `user:rebuild` writes it): the games of the last 10 days (`id`, `g` game, `at` start, `n` answers and practised items; a game sent in parts adds to its entry), at most 500. "Tento týden" counts the games since Monday 0:00 local time and their `n` ("3 hry a 28 úkolů"); with none, "Nový týden právě začal". Never compared with an earlier week.
- Per subject: English by word, math by fact, the clock by kind of task; "umím N slovíček / příkladů / úloh", "učím se N", "nejde mi N" with a bar of the three, no percentages. The owl wears the props of the subject played last.
- Decisions after review (lead, for the owner, 2026-12-13): best results recorded in F1 without a word set stay unshown; the custom selection's menu shows **no stars** (the selection changes, so a best result there means nothing), its games are still recorded; English Learn and the Pyramid stay without stars; "umím 0 z 10" stays hidden while empty stars show; "nejde mi" is drawn in the star yellow, never red; "úkolů" is the word for the week's count; the bucket README is written only when missing (nothing deployed yet).
- **Never a zero count** on "Můj pokrok": a subject shows only its non-zero parts (Prvouka with one item learning: just "učím se 1"), all zero is "Tady teprve začneme 🌱"; the week line leaves out "a 0 úkolů".

## F3 notes

- Without acorns (F6): A19's "acorns earned and spent" waits for F6; no button or empty place for it now.
- **Gate**: without a PIN, a "Pro rodiče" step (one button and a hint that `pnpm user:pin <login>` sets a PIN); with a PIN, a PIN pad (`NumPad`, typed digits too). The profile carries `pin: true/false`, so the app shows the right one with no extra request; a PIN set after the app started answers 403 `pin` and the pad appears.
- **PIN throttle**: as the login, the try is claimed in user.json (`failedPins`, `lastPinAttempt`, a conditional write) before PBKDF2; parallel tries take turns (a lost race is a 429 without deriving). 5 wrong PINs wait **60 s** (the login waits 30 s: a PIN has only 10,000 values), forgotten 15 minutes after the last try. Own counter: wrong PINs never lock the child's login.
- **Parent token** (chosen over a second cookie or the PIN on every request): `POST /api/parent/unlock` answers a token signed with `SESSION_KEY` over `parent.<payload>` (so a session cookie never passes as one), valid 30 minutes, naming the user and `sessionVersion` (logging out everywhere ends it). The app keeps it in memory and sends it in `x-parent-token`: no other site can send a custom header, nothing stays on the device, leaving the page forgets it (a reload asks again). The PIN is derived once per visit.
- **Month transport**: `GET /api/parent/:grade?month=YYYY-MM[&progress=1]` answers the stored files as they are, one JSON header line with their byte lengths, then the bytes (`src/lib/progress/bundle.ts`), streamed from storage; the API parses nothing, so its CPU stays flat however heavy the month. The browser parses and validates each day (a broken day shows "Tento den se nepodařilo přečíst", the rest stays). Restricted to the account's grade (games are stored only there, F1): another grade is 404.
- **Requests**: opening the view is unlock + the current month with progress.json + another month only when the last 30 local days reach into its files and it has days played there (2 or 3); "Starší měsíc" 1; "Umí to" / "Vynulovat" for all selected rows 1 (up to 100 items a request; more are sent in turn), and "Můj pokrok" follows without a request (the answer gives each item as stored, and the app shows that). The child's pages, navigation and logged-out play: none (guard test and e2e counts).
- **Store reads** (subrequests): the month reads user.json, history/index.json, progress.json and one file per day played that month: at most 34, under the free plan's 50 subrequests per request (R2 operations from a Worker count as subrequests; whether Pages Functions have the same limit is not stated in Cloudflare's docs, so the stricter number is assumed), fetched in parallel (6 connections at a time, the rest queued). An item change: about 7 (user.json, then index, day and progress read and written).
- **CPU** (`pnpm bench:parent`, heavy month: 2,000 items in progress.json (158 KB), 40 games of 20 answers on each of 30 days (75 KB a day, 2.25 MB the month); i3-9100, workerd / Node, ms per request, CPU only): month **2.5 to 3.1** / 2.5 to 3.0 (including consuming the 2.4 MB body); unlock with PIN 3.6 / 4.5 (the PBKDF2 derive); item 2.9 / 3.7. Parsing the month in the API instead (the design not taken) measured 23 / 25 ms, over the 10 ms limit. Runs vary by about 0.5 ms on this machine.
- **Item actions**: `POST /api/parent/:grade/items` `{ items, action }` (1 to 100 different, valid items; anything else 400). "Umí to" sets each item to level 4 (`t` now, `k` since when known); "Vynulovat" forgets it (counts and practice included). The day and progress.json are each written once for all items (`applyParentActions` copies the items once). Kept in the day's history as `actions` (`item`, `action`, `at`, server time). The answer gives each item as stored (null: not there); "Umí to" answered null (a full file) shows a calm notice.
- **Rebuild order** (review fix): each history game records when each of its batches reached the API (`parts`: `rcv`, `a` answers, `p` practised). `user:rebuild` replays every part at its arrival and every parent change at its time, so an offline batch arriving after "Vynulovat", or "Umí to" during a game sent in two parts, rebuild to what the API stored (tested). Files without `parts` replay at `started` as before.
- **PIN change** (review fix): user.json `pinVersion`, raised by `pnpm user:pin` (set or `--clear`); the parent token carries it, so a PIN change locks an open parent view at once while the child stays logged in (`sessionVersion` unchanged).
- **Format additions** (no deployed data, so no version change): progress items get `k` (when level 4 was reached, left out below 4), history answers `g` (what the child answered, only on wrong answers, at most 24 characters, control characters dropped; Quiz, Speech, the math games and the clock; True/False and Memory Chain have nothing useful to show), history days `actions`, history games `parts` (arrival times), user.json `failedPins`, `lastPinAttempt` and `pinVersion`.
- **What the page shows** (compact after the owner's review: "every word, compact enough for 50 or more a day"): "Posledních 30 dní" (a dot per local day, filled when played; total time and games). "Co nejde": one row per item, no card per item: the word ("pen – propiska"), the direction as a short tag (`č→a`, `a→č`, `🎤 vyslovit`, a legend once at the top), `✓1 ✗3`, last seen, and "zopakovat" for an item known but not seen for 14 days; one line at 1280, two short lines at 360 (word, then counts), rows 44px or more. Groups: English by unit (the first unit a word is in), math by pattern (sčítání and odčítání, each přes desítku or bez přechodu, with "33 chyb z 51 pokusů" over all facts of the pattern), the clock by kind; each a collapsible header with a count ("Unit 3 – Oblečení · 7"), groups worst first (most at "nejde mi", then most wrong answers), the first 15 rows of a subject open, the rest behind "Zobrazit všech N". Tapping a row selects it (the shared "chosen" look, with a tick); one sticky bar for the selection: 🔊 reads the selected English words in turn (each row highlighted while read), "Umí to", "Vynulovat" (confirm: "Označit 5 položek, že je umí?"), ✕. "Vývoj": words known at the end of each of the last 6 weeks (Monday to Sunday, local days), from when each became known (`k`) and its level now. "Historie": one line per local day ("Út 8. 12. 2 hry · 3 min · ✗2"), opening to each game on a line with its wrong answers after it (`pen → „pencil“`, `15 − 9 = 6 → „7“`) and the parent's changes. "Vytisknout" prints every row of "Co nejde" (also those behind "Zobrazit všech") as a dense black-on-white table.
- **Local days** (owner): the files stay named by UTC day; everything shown uses the child's local day from the device's time zone (`localDay`): the calendar, the history's days, "today", last seen and the weeks, so a game at 0:30 in Prague shows on that day (unit and e2e tests with Europe/Prague). The months loaded cover the UTC files one day either side of the 30 local days.
- Link "Pro rodiče" sits small under "Odhlásit" on "Můj pokrok" (at least 44px). Since F4 and F5 added their tiles the page scrolls on a phone, so the link is at its end, a scroll away (the grade 2 fit test at 360x740 and 1280x800 checks it).

## Storage and server (owner, 2026-12-13, before F3)

*(owner)* "Clean and extensible, the storage layer easy to swap, e.g. if we migrate to our own server later." Done as the first commits of F3, behaviour unchanged:

- The API is a framework-free core in `server/core/` (handlers of `Request` and a context of store, secrets, time and log; one route table); it imports no Cloudflare or Node API (a guard test). Pages Functions only wire it (`functions/api/[[path]].ts`, `r2Store`).
- `Store` in our own terms (`read` with a version, conditional `write`, `delete`, optional `list`) with adapters for R2, a folder (`fsStore`: atomic rename, content-hash versions, per-key lock), memory and wrangler (the scripts). One contract test suite runs on memory, a folder and R2 (Miniflare).
- `server/node.ts` (`pnpm serve:node`) serves the build and the API from a folder: a move to our own server is configuration. The scripts take `--dir` for such a folder.
- Review fixes: the Node host (`server/node-server.ts`) builds every request URL on the required `PUBLIC_ORIGIN` (the Origin check works behind an https proxy; a broken Host header cannot throw), runs each request in its own try, answers unparsable requests 400 and bodies over 128 KiB 413, and pipes streams with `pipeline` (an aborted download is not an error), all tested on a real socket. The guard test follows the whole import graph of the core (through `src/lib/progress`) and every form of import.
- `pnpm bench:results` unchanged on the core: 3.0 ms in workerd for one game, 3.7 ms for ten (was 3.1 and 3.7). No request changed.

## F4 notes

- **Client only, no request of its own**: the round is chosen in the browser from `account.shown` (the progress loaded at the start with the games not sent yet), played as a known game and recorded through the same recorder and queue (one results batch at its end, as any game). No change to `functions/` or the server: the practice game is the game it is played as with the variant `practice` (`english:quiz:practice`, `math:problems:practice`, `world:clock:practice`), which the API already takes, so the history says it was practice and the stars on the normal cards (their own variants) never change. A separate game id (`practice:english`) would have needed the API's `GAME_IDS` changed.
- **The mix** (`choosePractice`, `src/lib/progress/practice.ts`): 6 hard ("nejde mi", level 1, or a known item not seen for 14 days, "připomenout"), 3 learning (2, 3), 1 known (4); a short tier is filled from the others in the order hard, learning, known; never the same item twice. Only hard items make a round: with none, nothing waits ("Všechno ti jde! 🎉") even while items are learning. A child with only hard items gets a round of only those (there is nothing easier to mix in). The first round is an easier item when there is one, so a round starts with a success. Within a tier the choice is random.
- **English**: one direction per word in a round, its hardest (tier, then level); a `say` item (Speech) is played as `cs-en` in the Quiz and recorded as `cs-en` (the Quiz cannot check speaking), so the say item itself does not move. The answers' pool is every word of the grade. The tile counts English by word without loading the words (a word removed from the content still counts until it is gone from the progress; its practice page then goes back to "Můj pokrok").
- **Clock**: each round has its own clock (digital or analog), task and kind of time; the time is drawn for the kind (`quarter` is :15 or :45, `five` any other 5 minutes, the hour as the game draws it). The child's settings for the hour hand and the wording apply. Kinds of a clock the grade does not enable are left out.
- **Math**: Příklady over the facts as recorded (`math:7+8`; a Pyramid, Cauldron or Train fact the same way), also in grade 1, which has no Příklady menu (the practice is not the game's menu).
- **Routes**: inside each subject (`/[grade]/english/practice`, `/math/practice`, `/world/practice`) rather than under `/me`, so they get the subject's header, content, motif rules and recording claim without copies; back goes to "Můj pokrok", the header says "🎯 Procvičování". The category id `practice` is reserved. Logged out a practice URL goes to the grade; nothing waiting (or an app start whose progress has not loaded yet) goes to "Můj pokrok".
- **End** (`PracticeDone`): the usual `GameDone` (score, stars, owl) plus "Lepší ve 4 věcech 🌟" (no gendered verb: "Lepší v 1 věci", "ve 2 to 4 věcech", "v 5 věcech") and the items whose level went up (levels before the round against the progress shown after it; a known item answered right stays known, so it is not listed). Nothing up: "Tohle ještě trénujeme 💪". "🎯 Procvičit další" only while something still waits; "📊 Můj pokrok" to leave.
- **"Můj pokrok"**: the 🎯 tile sits right under the greeting: "Na procvičení: 7 slovíček a 3 příklady" (no verb, so no agreement with the number; a number never wraps apart from its noun) and a button per subject that has something waiting, in the subject's colour; "Všechno ti jde! 🎉" without a button; before any game "Až si zahraješ, najdeš tu, co procvičit 🌱". Never a zero. With the tile the page **scrolls on a phone** (grade 2 at 360x740; F5 adds two more tiles, so it could not stay on one screen): the practice button is in view at once at 360x740 and 1280x800, the rest is a scroll away (the F2 fit test changed to say so).
- Tone (A15) checked on the new screens: no "neumíš", "chyba", "prohrála jsi"; the done screen's own lines are unchanged.

## F5 notes

- **Client only, no API request of its own**: the album and the suggestion are computed from `account.shown`. The grade's English words (emoji, unit names) come from its `words.json`, loaded once by the `/me` layout for "Můj pokrok" and every album page below it: **one static fetch** per visit to that area (served by Pages as a static file, often from the browser cache), none logged out. No change to `functions/` or the server code.
- **The one shared-logic change**: an optional item field `s` in progress.json (`ItemProgress.s`, `StickerMark` in `files.ts`; `nextMark` in `apply.ts`, called in `applyGame` after the level): `1` the item was "nejde mi" and is not known yet, `2` it reached "umím", `3` it reached "umím" after "nejde mi" (Odvážlivec). Once 2 or 3 it never changes (a known item that drops and is learnt again is not a second Odvážlivec). `parseProgress` accepts 1 to 3 or none; `rebuildProgress` replays it (it goes through `applyToProgress`); the bucket README text (`scripts/accounts.ts`) names it. Version-safe without a version change: an item without it counts its level (4 reached, 1 "nejde mi"); only a path to 1 and back up that ended before F5 is lost. The API writes it with the same code (no API change). It is needed for both Odvážlivec and "stickers never disappear": the level alone drops after a wrong answer.
- **Stickers**: an English word (its directions together), a math fact group, a clock task by kind of time. A sticker is reached when **some** item of it reached "umím" (so a word known one way keeps its sticker when the other way is first played); `known` when every played item of it is known now, else `due` (🔁: a known item not seen for 14 days, a drop after a mistake, a direction still learning). 🦁 when an item of it has mark 3. Practised only (Learn, Pexeso) is not played.
- **Math, bounded and readable** (88 stickers in all): to 10 a sticker per fact pair (`4 + 3` holds 3 + 4) and per subtraction family (`7 − 3` holds 7 − 4), 25 each plus one for every fact with a zero ("+ 0", "− 0", "s nulou"); 11 to 20 one per result ("= 14") or number subtracted from ("14 −"), 10 each; 21 to 100 one per ten ("21–30"), 8 each. Every fact the games can ask (numbers to 100) has exactly one sticker (tested). Pages: to 10 always; to 20 and to 100 when the grade's math settings reach them by default (grade 1: 20, grade 2: 100, `mathReach`), or once something of them was played (a child who set a larger number).
- **Clock**: a page per clock the grade enables (Digitální, Ručičkové hodiny), 8 stickers: "nastavím" and "přečtu" by "celá", "půl", "čtvrt", "minuty".
- **Routes**: `/[grade]/me/album` (the page cards per subject, `MenuCard` with "8 z 10", or "10 nálepek" before any) and `/[grade]/me/album/[page]` (`english-unit1`, `math-add-10`, `world-analog`; an unknown or hidden page is the 404 page). Under "Můj pokrok" rather than inside each subject (unlike F4's practice): the album is one book across subjects, not a game, so it needs no subject header, content or recording; it uses `LandingScene` like "Můj pokrok", with the page's subject colours (`data-subject`) on its cards and stickers. Logged out: the grade; another grade than the account's, or no progress loaded yet: "Můj pokrok".
- **Look**: not played grey and faded (the emoji greyscale), learning outlined in `--subject-ink` on the solid card colour, known in the subject accent fill (as a primary button, white text) with a still diagonal shine (no animation, so nothing moves and the read-aloud look stays the only pulse), 🔁 and 🦁 as small badges on its corners. English stickers are discs like a unit's icon, facts and clock tiles rounded squares, 4 a row on a 360px phone. An English sticker is a button that reads the English word (shared `reader`, `.speaking`); math and clock stickers do nothing, so they are pictures (`role="img"` with their name and state). Legend under the grid: "Čeká na tebe", "Učím se", "Umím", "Zopakovat", "Odvážlivec: nešlo to, teď to umím".
- **"✨ Něco nového"**: a game of the grade never played, in menu order (an English one in the first unit played, else the first unit, and only if that unit can fill it); else the first unit with nothing played; else the played unit with the smallest share of words known; none (all played, every unit known): the tile hides. A best result with the variant `practice` does not count as the game played; English Learn (no result) counts as played by a practised word or a recent Learn game. Links straight in: an English game to the game, a math or clock game to its menu (its variants and settings), a unit to its menu. Lines: "Nová hra · Unit 1", "Nová lekce", "Tady se ještě něco naučíš"; no gendered verb, never a number.
- **"Můj pokrok"**: the two tiles side by side right under the practice tile (glass links, the practice title's style, at least 48px, titles on one line on a phone), then the subjects. The practice button stays in view at once at 360x740 and 1280x800; at 844x390 the page scrolls to it. The album tile: "42 nálepek, 3 🦁" (the 🦁 part only when there is one), before any sticker "Tady budou tvoje nálepky 🌱".
- Tone (A15) checked on the new screens: no "neumíš", "chyba", "prohrála jsi"; nothing is taken away.
- **With F3** (merge on `feature/accounts-all`): the parent's "Umí to" sets `s` to 2 (the sticker reached; an earned 3 stays, a "nejde mi" item does not become Odvážlivec, as the child did not climb in a game); "Vynulovat" forgets the item, its sticker too. The parent view takes the words from the same `/me` layout (one static fetch); the nest (`/me/nest`, a demo until F6) skips that layout's login redirect and words.

## Nest (standalone)

Built ahead of F6 as a self-contained mini-game *(owner)*: `/[grade]/me/nest`, no link to it yet, played with pretend acorns from a demo store. Code and how to add an item: CLAUDE.md, "Nest and shop".

**Done**
- Pure modules in `src/lib/nest/` (catalogue, state and rules, food, the store interface), unit-tested; the drawings by item id in `art.ts`.
- Eight categories *(owner, after the first draft)*, 52 items (49 for sale, 3 starters): Na sovu 10, Kamarádi 6, Výzdoba hnízda 9, Domeček 4 (the plain nest free, then bought in order), Obloha a kouzla 6 (always on sale, never seasonal), Triky 5 (the wave free), Bubliny 4 ("Ahoj!" free), Jídlo 8. All drawn; none missing.
- The owl's rig gained slots `eyes`, `neck` and `back`, worn props (each takes its slot, so a hat replaces the Prvouka leaf), and the animations wink, dance, spin, hoot and eat; a synthesized `hoot` effect (never speech).
- The page: balance, the nest scene with the dressed owl (a button: her tricks in turn), tabs with big emoji, glass item cards with the price up front, a confirm step ("Koupit čepici za 30 🌰?"), buying puts the thing on at once, taking off and on is free, locked items say what unlocks them, too few acorns says "Ještě nasbírej 12 🌰" in the muted text colour. 48px controls; fits 360 × 740, 844 × 390 and 1280 × 800 in the morning and night themes.
- e2e `e2e/app/nest.spec.ts`, including no `/api/` request.

**Prices** (`ACORNS_PER_GAME` = 15, a typical game under A16: ten answers, about six right on items "učím se" or "nejde mi" at 2 each, 3 for finishing):

| Category | Items and prices (🌰) |
|---|---|
| Na sovu | Mašle 15, Čepice 30, Brýle 35, Šála 40, Klobouk 45, Sluchátka 50, Batoh 55, Plášť 60, Kouzelnický klobouk 80 (20 known words), Koruna 100 (15 games) |
| Kamarádi | Beruška 20, Šnek 30, Myška 40, Motýl 45, Ježek 55, Sovička 70 (10 games) |
| Výzdoba | Kytka v květináči 20, Kobereček 30, Lucerna 35, Obrázek 40, Girlanda 45, Houbová lampička 50, Houpačka 55, Knihovnička 60, Houpací síť 65 (5 games) |
| Domeček | Hnízdo (free), Útulné hnízdo 150, Dutina ve stromě 300, Domeček na stromě 600, each after the one before |
| Obloha a kouzla | Hvězdy 25, Padající listí 35, Sněhové vločky 40, Světlušky 45, Duha 50, Polární záře 90 (20 known facts) |
| Triky | Mávání (free), Mrknutí 20, Tanec 35, Hú hú 40, Otočka 50 |
| Bubliny | Ahoj! (free), Hello! 15, Hú hú! 25, Jdeme na to! 30 |
| Jídlo | Borůvky 5, Semínka 5, Jablíčko 8, Sušenka 8, Med 10, Palačinka 12, Polévka 12, Žaludový koláč 15 |

- The cheapest things (15 to 25) come after one or two games, in six categories, so something is always in reach; most (30 to 60) every 2 to 4 games; long goals at 80 to 100 (6 or 7 games); the homes about 10, 20 and 40 games, 1,050 acorns in all: several weeks of normal play (2 or 3 games a day).
- Food costs a game or less, so acorns keep a gentle use once everything is owned.

**Decisions** (lead, for the owner)
- Buying puts the thing on or in the nest at once (a trick plays, food is eaten); taking it off is one tap.
- One thing per slot: a hat, glasses, a scarf or bow, a backpack or cape, a bubble on the owl; one friend, one sky, one home; decorations have fixed spots (the swing and the hammock share one).
- Too few acorns shows no buy button, only how many to collect, in the muted text colour (never red, no pop-up).
- Locked items keep their price on view and say the rule ("Odemkne se, až budeš umět 20 slovíček", "až dohraješ 15 her"); unlocks never depend on days.
- Food is eaten at once, no pantry. Fullness is computed from `lastFedAt`, the last meal's size and the time: full for 8, 16 or 24 hours (snack, meal, feast), then content, from 72 hours "trochu hladová" and never anything worse (no starving, sickness, sadness, countdowns or notifications); a device clock that went back never makes her hungry; a full owl still eats ("Mňam, děkuju!"). `meals.fed` counts each food for fun. Hunger shows only in the nest; the owl looks and plays the same everywhere else. The tiny thought bubble on "Můj pokrok" the owner allowed is not built (optional; F6 may add it).
- Previews on cards are still; only the scene moves, and reduced motion stops it on the same picture.
- The demo store keeps its pretend nest in `hrave-uceni:nest-demo` (100 acorns, 12 known words, 25 known facts, 8 games, so some items are locked) and makes no request.

**F6 wires** (done in F6a, see "F6a notes": the demo store is gone, the purchase is `POST /api/shop` through a registry of kinds, prices and unlocks moved to `src/lib/economy/numbers.ts`; the table above is the standalone draft)
- An account `NestStore` in `nestStore()` when logged in: `load` from the progress loaded at the app start (acorns, `nest.json`, stats from `summary.ts`: known words, known facts, games), `buy` as `POST /api/shop/buy` (one request; the server runs the same `buy` from `src/lib/nest/`, so the modules stay relative-import-safe), `save` riding with the next results batch (A2). Logged out: the demo or no nest, owner's call.
- Earning acorns (A16), daily challenges and the weekly trip; the nest tile on "Můj pokrok".
- The dressed owl across the app (menus, `GameDone`, progress): pass `wornProps(state)` to `OwlGuide`'s `worn`; the greeting bubble replaces the subject bubble on menus.

## F6 decisions (owner, 2026-12-13)

These replace the acorn numbers in A16 and the price curve of the standalone nest. All numbers live in one data module so they can be tuned without code changes.

### Economy: small numbers a child can count
- **One wallet per account** (not per grade), stored with the nest (user level), so it carries over to the next grade. Every earning and spending is logged in the day history, so the balance can be rebuilt.
- **Earning:** finished game or practice round 1; a good game (2 or 3 stars) or a practice round where something improved +1; Odvážlivec +3; a daily challenge +2 (at most 3 a day). **Daily cap 15 from games** (challenges not counted); past it the game still plays and a calm line says "Dnes už máš všechny žaludy 🌰, zítra další". Replaces the "half after 30 minutes" rule (A16).
- **Targets:** a very active week about 80 to 100, a normal week (2 to 3 games a day) about 30 to 40.
- **Prices:** food 1 to 2; seeds flower 2, bush 5, tree 10; common items 5 to 15; better items 20 to 30; long goals 40 to 60; homes 30 / 60 / 100. The first item after 2 to 3 games; a grade's shop (about 30 items, about 600) lasts a school year of normal play, part of it unlocked by learning.
- **The shop grows with the child:** each grade adds a batch of 20 to 30 items and a new garden area; never thousands of items; nothing is ever removed or time-limited.
- **No pressure rules stay:** fixed prices, no sales, no random rewards for acorns, never real money, nothing disappears or decays by itself, no upkeep that must be paid.

### Spending (all wanted, never needed)
- **Recolouring:** everything visible can be recoloured (wearables, friends, decorations, homes, garden plants), about 6 colours per item, 1 acorn per change, back and forth any number of times.
- **Spells for the day:** fireworks, bubbles, balloons, confetti, a rainbow over the nest: 2 acorns, active until local midnight.
- **Feeder for forest visitors:** put food in the feeder (acorn 1: squirrel; seeds 1: sparrow; apple 2: hedgehog; berries 2: jay; later rarer guests). The visitor comes with the next finished game and stays in the nest that day. **Who comes is decided by the food, never random.** Each new visitor becomes an album sticker (page "Návštěvy").
- **Friends' wishes:** a new wish appears only when **at least 5 games** were played **and at least 2 days** passed since the last wish; at most one open wish; it never expires; fulfilling it (a gift bought for acorns) gives joy and a sticker; ignoring it costs nothing.
- **Sets:** completing a set (e.g. Zimní, Kouzelnická) gives an album sticker.

### Garden (practice as care)
- Seeds are bought with acorns; plots: 6 at the start, +6 per completed album page, at most 24 per grade; each grade opens a new area (grade 2 meadow, grade 3 pond, grade 4 orchard); rarer seeds unlock by learning.
- **Watering = a short practice:** the watering can starts a round of 5 questions (weak items and items due again, from the practice choice). Every answered question adds water, right or wrong. A full can grows every plant one step: flower blooms after 1 watering, bush 2, tree 4.
- **Rain:** a normal finished game grows the garden half a step.
- **Weeds = review of known items:** about every 4th game (by games, never by time) a weed appears; at most 3 at once. Each weed is one question about an item the child knows and is due again; a right answer pulls it; a wrong one leaves it ("Zkusíme to příště"). Weeds never harm or slow plants.
- **Care bonus:** a tree the child watered gives an extra fruit at harvest. Fruit trees and bushes give fruit about every 5 games, a treat for the owl (not a replacement for buying food).
- **Removing a plant** is the child's choice, with a confirm ("Vytrhnout jabloň? Semínko se nevrátí."): the seed is lost (a gentle acorn sink). Moving a plant is free. Nothing ever wilts or dies.

### Split
- **F6a:** economy (earning, cap, wallet, ledger), daily challenges, the shop on real acorns (account store, login required, API purchase), the dressed owl across the app, recolouring, spells for the day, the prices above.
- **F6b:** garden (watering practice, rain, weeds, fruit), feeder and visitors, friends' wishes, sets. Built, see F6b notes.

## F6b notes

Built on `feature/accounts-f6b` beside F6a (economy, wallet, purchase registry), against a local port so the two meet in one small integration step. Code and how to add a plant, visitor, wish or set: CLAUDE.md, "Garden, feeder, wishes and sets".

- **Where**: the garden is its own page `/[grade]/me/garden` (the nest page is full and per user, the garden per grade), the feeder, the wish and the sets `/[grade]/me/feeder`; both linked from the nest page when logged in (F6a adds the nest tile on "Můj pokrok"). Logged in only: everything that happens "with a game" reads the games the account recorded. Logged out the pages go to the grade (the nest stays a logged-out demo).
- **Games, not time**: there is no total game count in progress.json and F6b must not change `apply.ts`, so each slice keeps the ids of `recent` it has counted (`seen`; the ids still listed, so it stays small). A slice's first sync only notes what was played (no burst of rain or a wish for old games); syncing waits until the progress was loaded on this device (`progressReady`), so an app start's empty progress never counts. Accepted: a game older than the 10 days of `recent` that no garden visit saw is not counted (nothing is lost, it just never rains for it). Any game counts, the unfinished ones `recent` lists included.
- **Watering** (choice): the child picks the subject (a button per subject with something played), as one round must be one game. 5 questions from `choosePractice(..., 5)`; with nothing hard waiting, any 5 played items of the subject (so a child who knows everything can still water); before any game, no button and a line. Water is added at the round's end, a drop per question answered (a round left half way adds none). Played inside the subject layout (`/[grade]/<subject>/garden`), recorded as `<game>:garden` through the shared recorder: one results batch at its end. The round's own game ids are marked seen, so it is never rain too.
- **Weeds**: on the 4th, 8th, ... game counted, if fewer than 3; the item is the first known item due again (a known item not seen for 14 days, or reached "umím" and dropped), else the known item seen longest ago; none when nothing is known. A weed is one question at `?weed=<id>` in its subject's game; right pulls it, wrong (first try) leaves it: "Zkusíme to příště". Its answer rides with the queue (sent at once only if no batch went in the last 2 minutes).
- **Growth**: half steps; a watering grows every plant one step and marks it cared for; rain half a step per game. Flower 1 watering, bush 2, tree 4. Fruit on the 5th, 10th, ... game for grown fruit plants (at most 3 waiting); a tree cared for since its last harvest gives one more at harvest. Fruit goes to a basket and to the owl one at a time ("Mňam, děkuju!"); it is not nest food (F6a's food stays the only way to feed her in the nest).
- **Plots**: 6 plus 6 per album page with every sticker reached, at most 24; never fewer than once opened. Areas: grades 1 and 2 the meadow (grade 1 had no area in the plan; the app's first grade gets one), pond and orchard as data for grades 3 and 4.
- **Seeds**: flowers daisy, tulip, sunflower (10 known words); bushes rose, raspberry (fruit), blueberry (fruit, 20 known facts); trees oak, apple (fruit), cherry (fruit, 30 known words). Prices from the F6 decisions: 2, 5, 10. Pulling out asks "Vytrhnout jabloň? Semínko se nevrátí."; moving is free (onto a planted plot the two swap).
- **Feeder**: one food at a time; acorns 1 squirrel, seeds 1 sparrow, apple 2 hedgehog, berries 2 jay, carrot 2 hare (20 known facts), hay 2 deer (20 known words), honey 2 badger (40 known words). Each card shows who the food brings (the child chooses the guest). The visitor comes at the first counted game after the food went in and stays the local day it was noticed (the page is opened), a new visitor replacing the last.
- **Wishes**: 8 friends' wishes in a fixed cycle (gifts 2 or 3 acorns); 5 games counted since the last wish appeared (the first wish: 5 games, the games of `recent` at the first sync included) and 2 local calendar days since then; a clock set before the last wish's day restarts the 2 days from today. Fulfilled: "Šnek má radost! 💛" that day and a sticker (once per wish).
- **Sets**: 5 sets of catalogue ids (Zimní sbírka, Kouzelnická sbírka, Lesní kamarádi, Čtenářský koutek, Oslava); complete once every item is owned, then complete for good. Shown on the feeder page without a zero count.
- **Album** (the minimal extension): `src/lib/nest/album.ts` builds two pages in the existing `AlbumPage` shape from the slices, "Návštěvy" (a sticker per visitor) and "Dárky a sbírky" (per wish and per set), `new` until earned, then `known`; the album index shows them in a section "U hnízda" and the page route accepts their ids (`NEST_PAGES`). Nothing in `progress/album.ts` changed except "Něco nového" ignoring the `garden` variant like `practice`; the "Můj pokrok" album tile still counts learning stickers only.
- **Requests**: none of its own. Looking at the garden, feeder or album: nothing beyond the app start (e2e). A watering round: one `POST /api/results`. Buying: the demo wallet in `appStorage`.

**Integration with F6a** (TODO)
- Register the kinds: each `PURCHASE_KINDS` entry is pure over its slice, so one adapter line each, e.g. `registry.add('seed', slice((s) => s.gardens[a.grade], (s, g) => ...), seedPurchase)`: the adapter picks the slice from F6a's state, passes `args` (with `stats` computed on the server from progress.json, never trusted from the client) and writes the slice back; the price check and the spend stay in the registry.
- Storage: feeder, wishes and sets into nest.json (user level), the garden into progress.json per grade (or nest.json keyed by grade), each as the slice it is (`version: 1`, `normalize*` as the parser). Free changes (moving, harvesting, watering, weeds, syncs) ride with the next results batch like outfit changes (A2).
- Swap `gardenWallet()` for F6a's account wallet; the "Ukázka" lines go with it.
- Optional: draw today's visitor in `NestScene` (a spot like `friend`), so it stays "in the nest" there as well as on the feeder page.

## F6a notes

Built as decided above; the details decided while building:

- **One pure module set** in `src/lib/economy/` (relative imports only): numbers, local days, earning, the wallet, challenges, the ledger and the purchase pipeline. The API, the browser (what waits in the queue, the optimistic purchase) and the e2e fake run the same functions, so the shown balance cannot differ from the stored one except by what the API has not seen.
- **The wallet** is `users/<login>/nest.json` (acorns, games finished, the nest, per local day the acorns from games and the challenges paid, ids applied, the last 20 purchases, `parts` for F6b's own state). Each acorn is a `ledger` line in the history day of the grade it came from (purchases in the account's grade, UTC file), so `user:rebuild` rebuilds nest.json from every grade's history. A rebuild restores what was earned and bought; what was worn is what each purchase put on (a free change is not in the ledger).
- **Local day**: every game carries the device's offset (`tz`, minutes east), every purchase too. The cap and the challenges count per local day; spells end at the child's midnight. A game sent more than 7 days late (`EARN_WINDOW_DAYS`) earns nothing (a device offline for weeks cannot fill old days).
- **The cap** counts the acorns from games of a local day over every grade (the counters live in the account's wallet); challenges are on top, at most 3 a day. Past the cap the game is recorded as usual, its ledger line has `n` 0 and `capped`.
- **Free changes ride with the results batch** (`nest` in the batch, the latest arrangement only), never a request: chosen over a free `arrange` purchase kind because a child dressing the owl would make one request per tap; the batch is sent anyway at the next game end, at the next app start, or by the page-hide beacon (a batch without games is allowed when it carries `nest`).
- **Challenges** are picked from the date, login and grade only (seeded), not from the progress, so they stay the same all day and the API picks the same; whether one is done is counted from `recent` (finished games of that local day: which game, right answers, stars). The batch that finishes one pays it, attached to its last game, so `GameDone` shows it in the game's "+N 🌰".
- **Unlocks** count album stickers reached instead of completed album pages: the API has no content files to know a page's size, and stickers can be counted from progress.json alone (`stickersReached`). About half the things (22 of 41 not food) unlock by learning or playing (words, facts, games, stickers), never by days.
- **Prices** (`ITEM_TERMS`): food 1 to 2, common 5 to 15, better 20 to 30, long goals 40 to 60, homes 30 / 60 / 100; the shop without food is about 900 acorns. A normal week (2 to 3 games a day) brings 30 to 40, an active one 80 to 100 (`numbers.test.ts` models both): the first thing after 2 or 3 games, each home after about 1, 2 and 3 normal weeks of saving, the whole shop over months.
- **Colours** are six hue turns of each drawing (an SVG `feColorMatrix`, so shading and dark lines stay; never a CSS filter, which would break glass) for wearables, friends, decorations and homes; skies, tricks, bubbles and food keep theirs. 1 acorn per change, back to the own colour too.
- **Spells** (2 acorns) are drawn over the nest until local midnight; reduced motion shows the same picture still. One of each per day; casting another adds it.
- **Request budget** unchanged: earning rides on the results batch (the answer carries the wallet), the progress load at the app start also answers the wallet, a purchase is one request (the waiting batch is sent first, so its acorns can be spent), logged out none. The shop has no list request: the catalogue is in the bundle.
- **CPU** (`pnpm bench:results`, workerd, 2,000 items, 40 games today, a full nest.json): one game 3.2 ms (was 3.0), ten games 4.0 ms (was 3.7), the worst purchase (an item whose unlock reads progress.json) 5.3 ms. `pnpm bench:parent`: month 2.5 ms, unchanged.
- **Not done** in F6a: the parent's "add acorns" (A19; the owner can raise `acorns` in nest.json by hand, a rebuild forgets it), the owl's thought bubble on "Můj pokrok", the weekly trip.

## Sources checked (2026-12-13)

- Cloudflare R2 pricing (free: 10 GB-month, 1M Class A, 10M Class B operations a month): https://developers.cloudflare.com/r2/pricing/
- Workers limits (free: 10 ms CPU per request, 100,000 requests a day): https://developers.cloudflare.com/workers/platform/limits/
- workerd caps PBKDF2 at 100,000 iterations in production (2023 issue; current value unconfirmed): https://github.com/cloudflare/workerd/issues/1346
- Whether R2 asks for a payment card is unclear (Cloudflare says no card needed; third-party guides report a prompt); checked in F0.
