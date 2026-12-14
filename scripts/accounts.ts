/**
 * Accounts and data in R2 (docs/plans/accounts.md, docs/accounts-setup.md):
 *
 *   pnpm user:add <login> --name "Anička" [--avatar 🦊]
 *   pnpm user:passwd <login>          new password, logs out every device
 *   pnpm user:deactivate <login>      cannot log in, every device logged out
 *   pnpm user:activate <login>        can log in again
 *   pnpm user:remove <login>          the user's files and entry
 *   pnpm user:pin <login> [--clear]   the parent view's 4-digit PIN, or none
 *   pnpm user:rebuild <login>         progress.json and nest.json again from history
 *   pnpm data:pull [--out r2-data]    everything to a local folder, same layout
 *   pnpm data:push <file> [--root r2-data]  one file back, validated first
 *   pnpm data:backup                  a dated copy in backups/
 *
 * Every command takes `--local` (the local copy of `wrangler pages dev`),
 * `--preview` (the previews' bucket) or `--dir <path>` (a data folder with
 * the bucket's layout, as `server/node.ts` serves it: our own server). All
 * go through the same `Store` as the API (server/core/store.ts): wrangler
 * for R2 (scripts/r2.ts), the folder store for `--dir`. Passwords are asked
 * for and hashed here; only the hash is stored. Writes are not conditional:
 * run the commands while no child is playing.
 *
 * R2 cannot be listed through wrangler (wrangler 4 has `r2 object get`, `put`
 * and `delete`, no `list`), so the history days come from the user's
 * `history/index.json`, which the API writes; without one, the scripts probe
 * every day since the account was created (slow: a wrangler call a day). A
 * store that lists (`--dir`) lists a user's files instead.
 */
import { readFile } from 'node:fs/promises';
import { relative, resolve, sep } from 'node:path';
import { createInterface } from 'node:readline';
import { parseArgs } from 'node:util';
import { fsStore } from '../server/fs-store.ts';
import { hashPassword } from '../server/core/password.ts';
import type { Store } from '../server/core/store.ts';
import { rebuildWallet } from '../src/lib/economy/ledger.ts';
import { parseWallet, walletKey } from '../src/lib/economy/wallet.ts';
import { rebuildProgress } from '../src/lib/progress/apply.ts';
import {
  formatFile,
  historyIndexKey,
  historyKey,
  isLogin,
  parseHistory,
  parseIndex,
  parseProgress,
  parseUser,
  parseUsers,
  progressKey,
  userKey,
  usersKey,
  type HistoryFile,
  type UserFile,
  type UsersFile,
} from '../src/lib/progress/files.ts';
import { BUCKETS, wranglerStore, type Target } from './r2.ts';

/** Long enough for the 10,000 PBKDF2 iterations to matter (plan, F0); two words are easy for a child. */
const MIN_PASSWORD = 5;
const README_KEY = 'README.md';

class UsageError extends Error {}

function fail(message: string): never {
  throw new UsageError(message);
}

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    name: { type: 'string' },
    avatar: { type: 'string' },
    out: { type: 'string' },
    root: { type: 'string' },
    local: { type: 'boolean', default: false },
    preview: { type: 'boolean', default: false },
    'persist-to': { type: 'string' },
    dir: { type: 'string' },
    yes: { type: 'boolean', default: false },
    clear: { type: 'boolean', default: false },
  },
});

const [command, ...args] = positionals;
const target: Target = {
  bucket: values.preview ? BUCKETS.preview : BUCKETS.production,
  local: values.local,
  persistTo: values['persist-to'],
};
const store: Store = values.dir ? fsStore(resolve(values.dir)) : wranglerStore(target);
/** Where the commands act, for their messages. */
const where = values.dir ? resolve(values.dir) : target.bucket;

const getText = async (key: string) => (await store.read(key))?.text ?? null;
async function getJson(key: string): Promise<unknown> {
  const text = await getText(key);
  return text === null ? null : JSON.parse(text);
}
const putText = async (key: string, text: string) => {
  await store.write(key, text);
};

/** One line from the terminal; hidden while typed when `hidden` (passwords). */
function ask(question: string, hidden = false): Promise<string> {
  return new Promise((done) => {
    const rl = createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: !!process.stdin.isTTY,
    });
    if (hidden && process.stdin.isTTY) {
      // Echo nothing but the question.
      (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (s: string) => {
        if (s.includes(question)) process.stdout.write(question);
      };
    }
    rl.question(question, (answer) => {
      rl.close();
      if (hidden && process.stdin.isTTY) process.stdout.write('\n');
      done(answer);
    });
  });
}

async function askPassword(): Promise<string> {
  console.log(
    `At least ${MIN_PASSWORD} characters. Two words a child remembers are best ("zelena-zirafa").`,
  );
  const first = await ask('Heslo: ', true);
  if (first.length < MIN_PASSWORD)
    fail(`The password needs at least ${MIN_PASSWORD} characters; try two words ("modry-slon").`);
  if (process.stdin.isTTY) {
    const again = await ask('Heslo znovu: ', true);
    if (again !== first) fail('The passwords differ.');
  }
  return first;
}

function loginArg(): string {
  const login = args[0];
  if (!login || !isLogin(login))
    fail('Give a login name: lowercase letters, digits and hyphens, no diacritics (anicka).');
  return login;
}

async function readUsers(): Promise<UsersFile> {
  const raw = await getJson(usersKey);
  if (raw === null) return { version: 1, users: {} };
  return parseUsers(raw) ?? fail(`${usersKey} is not valid; fix it first.`);
}

async function readUser(folder: string): Promise<UserFile> {
  const raw = await getJson(userKey(folder));
  if (raw === null) fail(`There is no ${userKey(folder)}.`);
  return parseUser(raw) ?? fail(`${userKey(folder)} is not valid; fix it first.`);
}

async function folderOf(login: string): Promise<string> {
  const entry = (await readUsers()).users[login];
  return entry?.folder ?? fail(`There is no user ${login}.`);
}

const put = (key: string, value: unknown) => putText(key, formatFile(value));

const README = `# Hravé učení: data

Written by the API and \`scripts/accounts.ts\` (docs/plans/accounts.md, Data).

- \`users.json\`: login name -> folder, active (false: cannot log in). Use
  \`pnpm user:deactivate\` / \`user:activate\`; if you edit \`active\` by hand, also raise
  \`sessionVersion\` in the user's user.json, or a device logged in stays logged in.
- \`users/<login>/user.json\`: name, avatar, password hash, sessionVersion
  (raise it to log out every device), failedLogins and lastAttempt (the login wait),
  \`pin\` the parent view's PIN hash (null: no PIN, the parent view opens behind a
  "Pro rodiče" step) with failedPins and lastPinAttempt (the PIN wait) and pinVersion
  (raised with every PIN change: an open parent view locks, the child stays logged in). Edit name
  and avatar by hand; the password only with \`pnpm user:passwd\`, the PIN only
  with \`pnpm user:pin\` (\`--clear\` removes it).
- \`users/<login>/progress.json\`: item levels and best results, one file for every grade
  the child plays in (an account has no grade); rebuild it
  from history with \`pnpm user:rebuild <login>\` after a hand edit goes wrong. Each item
  is one line with short names: \`l\` level as last answered (0 never played, 1 "nejde
  mi", 2 and 3 "učím se", 4 "umím"; a 4 past its interval shows as 3 "zopakovat", past
  twice the interval as 2), \`r\` right and \`w\` wrong answers, \`p\` times practised
  in Learn or Pexeso (left out when 0), \`t\` last answered (left out when never), \`k\`
  since when it is at level 4 (the parent's "Vývoj"; left out below 4), \`s\` the album
  sticker (1 was "nejde mi", 2 reached "umím", 3 reached it after "nejde mi":
  Odvážlivec; left out before any of these), \`i\` the review interval in days once
  known (14, 30 or 60; left out when it is 7 and below level 4).
  Items are the same in every grade (a word known is known everywhere). \`best\` holds the
  best result per grade, game and variant (\`best["1"]["english:quiz:unit1"]\`: an English
  game's variant is the unit), \`stars\` as the done screen showed them. \`recent\` lists
  the games of the last 10 days for "Tento týden", one line each: \`id\` the game, \`g\`
  which game, \`gr\` its grade, \`at\` when it started, \`n\` answers and practised items.
- \`users/<login>/history/<YYYY-MM-DD>.json\`: every game of that day (UTC), with its
  \`grade\`, each answer one line (\`item\`, \`right\`, \`at\`, and \`g\` what the child answered, on
  some wrong answers); \`parts\` says when each batch of the game reached the API (\`rcv\`,
  with its \`a\` answers and \`p\` practised items); and \`actions\`: the parent's changes
  that day (\`known\` sets an item to level 4, \`reset\` forgets it). \`pnpm user:rebuild\`
  replays games and changes in the order they arrived.
- \`users/<login>/history/index.json\`: the days that have a file.
- \`users/<login>/nest.json\`: the owl's nest and the acorns (one for all grades).
  \`acorns\` the balance, \`games\` games finished (unlocks), \`nest\` what is owned,
  worn (\`worn\`), placed (\`placed\`), its colours (\`colors\`, 1 to 5: another
  colour), today's spells (\`spells\`) and meals; \`days\` per local day the acorns
  from games (\`g\`, at most 15, all grades together) and the challenges paid (\`c\`,
  each with its grade: \`2:games\`); \`applied\` the batches and purchases counted (each
  counts once); \`spent\` the last purchases;
  \`parts\` the garden (\`garden\`, version 2: its areas, one per grade, with
  their columns and plants, the can, the weeds and the basket; an older
  \`gardens\`, one per grade, is read into it), the feeder and the friends' wishes.
  Every acorn is also a line in the day's history (\`ledger\`: \`n\` acorns, \`why\`
  game, challenge, shop (a seed, a column, an area too) or change (a free
  garden change: moving, picking, giving from the basket), \`d\` the child's local
  day, \`gr\` the grade): \`pnpm user:rebuild\` makes nest.json again from those
  lines, the garden, the feeder and the wishes included. To give acorns by hand, raise \`acorns\` (a
  rebuild forgets it).

Every file has "version": 1. Edit a local copy (\`pnpm data:pull\`) and send it back with
\`pnpm data:push <file>\`, which checks it first.
`;

async function userAdd() {
  const login = loginArg();
  const name = values.name?.trim() || fail('Give --name, the name the child sees ("Anička").');
  const users = await readUsers();
  if (users.users[login]) fail(`User ${login} exists already.`);
  const password = await askPassword();
  const user: UserFile = {
    version: 1,
    login,
    name,
    avatar: values.avatar ?? '',
    created: new Date().toISOString(),
    password: await hashPassword(password),
    pin: null,
    // Unique per account: a login removed and added again never accepts an old cookie.
    sessionVersion: Math.floor(Date.now() / 1000),
    failedLogins: 0,
    lastAttempt: null,
  };
  await put(userKey(login), user);
  await put(usersKey, {
    ...users,
    users: { ...users.users, [login]: { folder: login, active: true } },
  });
  if ((await getText(README_KEY)) === null) await putText(README_KEY, README);
  console.log(`Added ${login} (${name}) to ${where}.`);
}

async function userPasswd() {
  const folder = await folderOf(loginArg());
  const user = await readUser(folder);
  const password = await askPassword();
  await put(userKey(folder), {
    ...user,
    password: await hashPassword(password),
    sessionVersion: user.sessionVersion + 1,
    failedLogins: 0,
    lastAttempt: null,
  });
  console.log(`New password for ${user.login}; every device is logged out.`);
}

/** Every device of `folder` logged out: its cookies carry an older sessionVersion. */
async function endSessions(folder: string): Promise<void> {
  const user = await readUser(folder);
  await put(userKey(folder), { ...user, sessionVersion: user.sessionVersion + 1 });
}

async function setActive(active: boolean) {
  const login = loginArg();
  const users = await readUsers();
  const entry = users.users[login] ?? fail(`There is no user ${login}.`);
  await put(usersKey, { ...users, users: { ...users.users, [login]: { ...entry, active } } });
  await endSessions(entry.folder);
  console.log(
    active
      ? `${login} can log in again.`
      : `${login} cannot log in any more; every device is logged out.`,
  );
}

/** The parent view's PIN (A5): 4 digits, asked for and hashed here; `--clear` removes it. */
async function userPin() {
  const folder = await folderOf(loginArg());
  const user = await readUser(folder);
  if (values.clear) {
    await put(userKey(folder), {
      ...user,
      pin: null,
      failedPins: 0,
      lastPinAttempt: null,
      pinVersion: (user.pinVersion ?? 0) + 1,
    });
    console.log(`${user.login} has no PIN: the parent view opens behind the "Pro rodiče" step.`);
    return;
  }
  const pin = await ask('PIN (4 číslice): ', true);
  if (!/^[0-9]{4}$/.test(pin)) fail('The PIN is 4 digits (1234).');
  if (process.stdin.isTTY) {
    const again = await ask('PIN znovu: ', true);
    if (again !== pin) fail('The PINs differ.');
  }
  await put(userKey(folder), {
    ...user,
    pin: await hashPassword(pin),
    failedPins: 0,
    lastPinAttempt: null,
    pinVersion: (user.pinVersion ?? 0) + 1,
  });
  console.log(`${user.login}'s parent view now asks for the PIN.`);
}

/** Days from the account's creation to today (when history/index.json is missing). */
function daysSince(created: string): string[] {
  const days: string[] = [];
  const d = new Date(`${created.slice(0, 10)}T00:00:00.000Z`);
  const end = new Date().toISOString().slice(0, 10);
  while (d.toISOString().slice(0, 10) <= end) {
    days.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return days;
}

/** The user's history days: the index, or every day since `created` to probe. */
async function historyDays(folder: string, created: string): Promise<string[]> {
  const index = parseIndex(await getJson(historyIndexKey(folder)));
  if (index) return index.days;
  console.warn(`No ${historyIndexKey(folder)}: probing every day since ${created}.`);
  return daysSince(created);
}

/** The user has played (a history index or a progress file). */
const hasPlayed = async (folder: string): Promise<boolean> =>
  (await getText(historyIndexKey(folder))) !== null ||
  (await getText(progressKey(folder))) !== null;

/** Every key of a user's data: listed when the store can, else what the layout names. */
async function userKeys(folder: string): Promise<string[]> {
  if (store.list) return store.list(`users/${folder}/`);
  const keys = [userKey(folder), walletKey(folder)];
  if (!(await hasPlayed(folder))) return keys;
  const user = parseUser(await getJson(userKey(folder)));
  keys.push(progressKey(folder), historyIndexKey(folder));
  const days = await historyDays(folder, user?.created ?? new Date().toISOString());
  for (const day of days) keys.push(historyKey(folder, day));
  return keys;
}

async function userRemove() {
  const login = loginArg();
  const users = await readUsers();
  const entry = users.users[login] ?? fail(`There is no user ${login}.`);
  if (!values.yes) {
    const answer = await ask(`Type ${login} to remove the user and all their data: `);
    if (answer.trim() !== login) fail('Nothing removed.');
  }
  const rest = Object.fromEntries(Object.entries(users.users).filter(([name]) => name !== login));
  // Logged out first, so a cookie ends even if a delete below fails.
  if ((await getText(userKey(entry.folder))) !== null) await endSessions(entry.folder);
  await put(usersKey, { ...users, users: rest });
  for (const key of await userKeys(entry.folder)) {
    if ((await getText(key)) !== null) await store.delete(key);
  }
  console.log(`Removed ${login}.`);
}

/** Every history day of the user, read and checked. */
async function userHistories(folder: string, created: string) {
  const histories: HistoryFile[] = [];
  for (const day of await historyDays(folder, created)) {
    const raw = await getJson(historyKey(folder, day));
    if (raw === null) continue;
    histories.push(parseHistory(raw) ?? fail(`${historyKey(folder, day)} is not valid.`));
  }
  return histories;
}

/**
 * progress.json (every grade) from the history, and nest.json (acorns, the
 * nest) from its ledger lines. Rebuilt is what was earned and bought, the
 * garden, the feeder and the wishes (games and free changes are ledger
 * lines too); what was worn is what each purchase put on.
 */
async function userRebuild() {
  const folder = await folderOf(loginArg());
  const user = await readUser(folder);
  const now = new Date().toISOString();
  const histories = await userHistories(folder, user.created);
  const progress = rebuildProgress(histories, now);
  await put(progressKey(folder), progress);
  console.log(
    `Rebuilt ${progressKey(folder)} from ${histories.length} day(s): ${Object.keys(progress.items).length} items.`,
  );
  const wallet = rebuildWallet(histories, now);
  await put(walletKey(folder), wallet);
  console.log(`Rebuilt ${walletKey(folder)}: ${wallet.acorns} acorns, ${wallet.games} games.`);
}

/** Everything into a folder with the same layout (the folder store, so `--dir` reads it). */
async function pullTo(dir: string): Promise<number> {
  const keys = [README_KEY, usersKey];
  const users = await readUsers();
  for (const { folder } of Object.values(users.users)) keys.push(...(await userKeys(folder)));
  const copy = fsStore(dir);
  let count = 0;
  for (const key of keys) {
    const text = await getText(key);
    if (text === null) continue;
    await copy.write(key, text);
    count++;
  }
  return count;
}

async function dataPull() {
  const dir = resolve(values.out ?? 'r2-data');
  console.log(`Pulled ${await pullTo(dir)} files from ${where} to ${dir}.`);
}

async function dataBackup() {
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  const dir = resolve('backups', `${where}-${stamp}`);
  console.log(`Backed up ${await pullTo(dir)} files from ${where} to ${dir}.`);
}

/** The parser a key's file must pass. */
function parserFor(key: string): ((value: unknown) => unknown) | null {
  if (key === usersKey) return parseUsers;
  if (/^users\/[^/]+\/user\.json$/.test(key)) return parseUser;
  if (/^users\/[^/]+\/nest\.json$/.test(key)) return parseWallet;
  if (/^users\/[^/]+\/progress\.json$/.test(key)) return parseProgress;
  if (/^users\/[^/]+\/history\/index\.json$/.test(key)) return parseIndex;
  if (/^users\/[^/]+\/history\/\d{4}-\d{2}-\d{2}\.json$/.test(key)) return parseHistory;
  return null;
}

async function dataPush() {
  const file = resolve(args[0] ?? fail('Give the file to push (inside the pulled folder).'));
  const root = resolve(values.root ?? 'r2-data');
  const rel = relative(root, file);
  if (rel.startsWith('..') || rel === '') fail(`${file} is not inside ${root} (see --root).`);
  const key = rel.split(sep).join('/');
  const text = await readFile(file, 'utf8');
  if (key.endsWith('.md')) {
    await putText(key, text);
  } else {
    let value: unknown;
    try {
      value = JSON.parse(text);
    } catch (e) {
      fail(`${key} is not valid JSON: ${(e as Error).message}`);
    }
    const parse = parserFor(key);
    if (parse && parse(value) === null) fail(`${key} does not have the format the app writes.`);
    if (key === usersKey) {
      for (const [login, entry] of Object.entries((value as UsersFile).users))
        if (!parseUser(await getJson(userKey(entry.folder))))
          fail(`users.json names ${login}, whose user.json is missing or invalid.`);
    }
    await put(key, value);
  }
  console.log(`Pushed ${key} to ${where}.`);
}

const COMMANDS: Record<string, () => Promise<void>> = {
  'user:add': userAdd,
  'user:passwd': userPasswd,
  'user:deactivate': () => setActive(false),
  'user:activate': () => setActive(true),
  'user:remove': userRemove,
  'user:pin': userPin,
  'user:rebuild': userRebuild,
  'data:pull': dataPull,
  'data:push': dataPush,
  'data:backup': dataBackup,
};

const action = COMMANDS[command ?? ''];
if (!action) {
  console.error(`Commands: ${Object.keys(COMMANDS).join(', ')}`);
  process.exit(2);
}
try {
  await action();
} catch (e) {
  console.error(e instanceof UsageError ? e.message : e);
  process.exit(1);
}
