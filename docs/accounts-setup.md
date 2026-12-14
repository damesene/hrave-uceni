# Accounts: setup and owner tools

How to run the optional accounts (docs/plans/accounts.md) on Cloudflare's free plan, try them locally, and manage children's accounts and data. Nothing here is needed to play without an account.

What lives where:

- `functions/api/[[path]].ts`: the API as one Pages Function (`/api/login`, `/api/logout`, `/api/progress`, `/api/results`, `/api/shop`, `/api/parent/unlock`, `/api/parent`, `/api/parent/items`); it only wires R2 and the secret into the framework-free core in `server/core/` (logic also in `src/lib/progress/`).
- `static/_routes.json` (copied to `build/`): only `/api/*` runs Functions; every other request is a free static file.
- `wrangler.toml`: the compatibility date and the R2 binding `DATA` (`hrave-uceni-data` in production, `hrave-uceni-data-preview` in previews).
- `scripts/accounts.ts`: the `user:*` and `data:*` commands below.

## One-time setup in Cloudflare

**Do before merging and before pushing this branch.** `wrangler.toml` names both buckets. Pushing a branch makes Cloudflare Pages build a preview deployment (when preview deployments are on, the default), and that deployment binds `hrave-uceni-data-preview`; a deployment whose binding points at a bucket that does not exist will most likely fail (not verified here). Merging needs `hrave-uceni-data` the same way.

Not done or checked from this repository (no Cloudflare account here). The dashboard's wording may differ from what is written here; stop and report if a step asks for anything that could cost money.

1. **R2** (Dashboard, R2 Object Storage):
   - If R2 asks to be activated or for a payment card: the owner decides (A1). The free plan includes 10 GB-month, 1M Class A and 10M Class B operations a month; this app uses a tiny part. Note whether a card was asked for (F0 open question).
   - Create bucket `hrave-uceni-data` (location: automatic).
   - Create bucket `hrave-uceni-data-preview`.
   - Leave public access off on both (no public bucket URL, no custom domain).
2. **Pages project** (Dashboard, Workers & Pages, the project):
   - Settings, Build: root directory is the repository root (where `functions/` is), build command `pnpm build`, output `build`. Unchanged from today.
   - `wrangler.toml`: its `name` must be the Pages project's name; change `name = "hrave-uceni"` if the project is called otherwise. With this file in the repository, Pages takes the bindings and the compatibility date from it, and the dashboard shows them read-only.
   - Settings, Variables and Secrets: add a **secret** `SESSION_KEY` for Production with a long random value (`openssl rand -base64 32`), and another one with a different value for Preview. Never put it in `wrangler.toml`.
   - Settings, Bindings: check that `DATA` shows `hrave-uceni-data` for Production and `hrave-uceni-data-preview` for Preview.
3. **Usage alerts** (Dashboard, Notifications): add an alert for R2 and Workers usage if the free plan offers one (not verified). Without a payment card nothing can be charged: Workers stop answering past 100,000 requests a day, which logged-out play never reaches (it makes no API request).
4. **Deploy**: the deploy hook (main) works as before; the build also compiles `functions/`. After the first deploy, open `https://<site>/api/progress`: it should answer `{"error":"logged-out"}` with status 401, and `/1` should be the app as before.

## Checks on the real Cloudflare (rest of F0)

Run once after the first deploy to a preview or production, then note the results in docs/plans/accounts.md (F0 results):

- [ ] R2: did creating the buckets ask for a payment card? (yes or no)
- [ ] Create a test user in the preview bucket: `pnpm user:add test --name "Test" --preview`.
- [ ] Log in on the preview site 5 times, then open Workers & Pages, the project, Functions metrics (or Logs): the CPU time of `/api/login` must stay well under 10 ms (expected about 3 to 4 ms at 10,000 iterations; locally 3.4 ms). If it is near 10 ms, stop and report.
- [ ] Play one game logged in: Workers & Pages, the project, Functions requests shows one `/api/results` request for it; R2, `hrave-uceni-data-preview`, shows `users/test/progress.json`, `users/test/history/index.json`, `users/test/history/<YYYY-MM-DD>.json` and `users/test/nest.json` (the acorns). Play one more game in another grade: the same files, the game in the day's history with `"grade"` of that grade.
- [ ] Buy something in the nest ("Můj pokrok", 🪺 Hnízdo): one `/api/shop` request; `users/test/nest.json` shows it owned.
- [ ] Sow a seed in the garden ("Můj pokrok", 🌻 Zahrádka): one `/api/shop` request; `users/test/nest.json` shows the plant under `parts.gardens`.
- [ ] Workers & Pages, the project, Functions metrics: the CPU time of `/api/results` stays well under 10 ms (locally 4.6 ms in the worst realistic case, 5.2 ms with ten games at once, `pnpm bench:results`).
- [ ] Play logged out: the Functions request count does not change.
- [ ] Parent view (F3): open "Pro rodiče" as the test user. Functions requests shows `/api/parent/unlock` and one or two `/api/parent?month=...` requests, and their CPU stays well under 10 ms (locally 2.5 to 3.1 ms for a heavy month, `pnpm bench:parent`; with a PIN the unlock about 3.6 ms). Set a PIN with `pnpm user:pin test --preview` and open it again.
- [ ] `pnpm user:remove test --preview` afterwards.

## Owner tools

Install once: `pnpm install`, then `pnpm exec wrangler login` (opens the browser). Every command works on the production bucket; add `--preview` for the previews' bucket or `--local` for the local copy (see Local testing). The scripts write without conditions: run them while no child is playing.

| Command | What it does |
|---|---|
| `pnpm user:add anicka --name "Anička" [--avatar 🦊]` | Asks the password twice (at least 5 characters; two words a child remembers, such as `zelena-zirafa`, are best), hashes it here (PBKDF2-SHA256, 10,000 iterations), writes `users/anicka/user.json` and the entry in `users.json`. No grade: the child plays and is recorded in any grade |
| `pnpm user:passwd anicka` | A new password; every device is logged out (`sessionVersion` + 1) and failed logins reset |
| `pnpm user:deactivate anicka` | Cannot log in any more (`active: false`); every device is logged out (`sessionVersion` + 1). Data stays |
| `pnpm user:activate anicka` | Can log in again |
| `pnpm user:remove anicka` | Asks you to type the name, then deletes the entry and every file of the user (`--yes` skips the question) |
| `pnpm user:pin anicka` | The parent view's 4-digit PIN: asked twice, hashed here, wrong tries reset. `--clear` removes it (the parent view then opens behind a "Pro rodiče" step) |
| `pnpm user:rebuild anicka` | Makes `progress.json` again from the history days, and `nest.json` (acorns, the nest, the garden, the feeder and the wishes) from their ledger lines (after a hand edit went wrong) |
| `pnpm data:pull [--out r2-data]` | Copies all data to a local folder with the same layout (`r2-data/` is ignored by git) |
| `pnpm data:push r2-data/users/anicka/user.json [--root r2-data]` | Sends one edited file back; checks it is JSON in the format the app writes first |
| `pnpm data:backup` | A dated copy in `backups/` (R2 keeps no versions; ignored by git) |

Hand edits: pull, edit (display name, avatar in `user.json`; `active` in `users.json`), push. To log a child out everywhere, raise `sessionVersion` in `user.json`. **If you set `active` to false by hand, also raise `sessionVersion`**, or a device already logged in stays logged in (`user:deactivate` does both). The bucket's `README.md` describes the files.

The scripts find a child's history days in `history/index.json` (wrangler cannot list R2); if it is missing they try every day since the account was created, one wrangler call a day, which is slow but complete.

## Local testing

No Cloudflare account needed: wrangler runs the Functions in workerd and keeps R2 in `.wrangler/state` (ignored by git).

```bash
echo 'SESSION_KEY=local-dev-only' > .dev.vars                 # once (ignored by git)
pnpm user:add anicka --name "Anička" --local        # a local user
pnpm dev:api                                                  # build, then http://localhost:4319 with /api
```

`pnpm dev` (Vite on 5173) has no API: logging in there says "Teď se přihlásit nedá". The unit tests run the API on an in-memory bucket (`tests/unit/api/`), the e2e tests against a fake API (`e2e/app/accounts.spec.ts`); CI needs no Cloudflare.

`pnpm bench:pbkdf2` measures the password hashing in workerd and Node (F0); `pnpm bench:results` the CPU of the worst realistic results request; `pnpm bench:parent` the parent view's requests on a heavy month (F3).

## Own server (not deployed)

The same API runs without Cloudflare: `pnpm build`, then `SESSION_KEY=<long random text> PUBLIC_ORIGIN=https://<site> DATA_DIR=./data pnpm serve:node` serves the app and `/api/*` on port 4320 with the data as files in `DATA_DIR` (the bucket's layout). `pnpm data:pull --out data` copies R2 there; every script takes `--dir data` to work on that folder instead of R2 (`pnpm user:add anicka --name "Anička" --dir data`). Put an https proxy in front (the session cookie is `Secure`) and set `PUBLIC_ORIGIN` to the address the browser sees: the API compares every POST's Origin with it (`http://localhost:4320` for a local run).
