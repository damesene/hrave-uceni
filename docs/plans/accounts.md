# Plan: optional accounts, progress, practice and acorns

Status: **F0 (local part), F1 and F2 implemented** on branches `feature/accounts` and `feature/accounts-f2` (not deployed; the Cloudflare checks of F0 wait for the owner, see docs/accounts-setup.md). F3 onwards not started. Implementation goes phase by phase on the owner's explicit command, each phase its own branch and PR. Decisions by the owner are marked *(owner)*; the rest are the recommended defaults the owner accepted.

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
- progress.json holds at most 5,000 items (`MAX_ITEMS`; a grade has about 2,000); answers to further new items stay in history only. Items use short field names (`l`, `r`, `w`, `p`, `t`), described in the bucket's README.md.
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

**F6 wires** (TODO)
- An account `NestStore` in `nestStore()` when logged in: `load` from the progress loaded at the app start (acorns, `nest.json`, stats from `summary.ts`: known words, known facts, games), `buy` as `POST /api/shop/buy` (one request; the server runs the same `buy` from `src/lib/nest/`, so the modules stay relative-import-safe), `save` riding with the next results batch (A2). Logged out: the demo or no nest, owner's call.
- Earning acorns (A16), daily challenges and the weekly trip; the nest tile on "Můj pokrok".
- The dressed owl across the app (menus, `GameDone`, progress): pass `wornProps(state)` to `OwlGuide`'s `worn`; the greeting bubble replaces the subject bubble on menus.

## Sources checked (2026-12-13)

- Cloudflare R2 pricing (free: 10 GB-month, 1M Class A, 10M Class B operations a month): https://developers.cloudflare.com/r2/pricing/
- Workers limits (free: 10 ms CPU per request, 100,000 requests a day): https://developers.cloudflare.com/workers/platform/limits/
- workerd caps PBKDF2 at 100,000 iterations in production (2023 issue; current value unconfirmed): https://github.com/cloudflare/workerd/issues/1346
- Whether R2 asks for a payment card is unclear (Cloudflare says no card needed; third-party guides report a prompt); checked in F0.
