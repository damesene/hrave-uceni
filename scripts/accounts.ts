/**
 * Accounts and data in R2 (docs/plans/accounts.md, docs/accounts-setup.md):
 *
 *   pnpm user:add <login> --name "Anička" --grade 2 [--avatar 🦊]
 *   pnpm user:passwd <login>          new password, logs out every device
 *   pnpm user:remove <login>          the user's files and entry
 *   pnpm user:rebuild <login> [--grade 2]   progress.json again from history
 *   pnpm data:pull [--out r2-data]    everything to a local folder, same layout
 *   pnpm data:push <file> [--root r2-data]  one file back, validated first
 *   pnpm data:backup                  a dated copy in backups/
 *
 * Every command takes `--local` (the local copy of `wrangler pages dev`) and
 * `--preview` (the previews' bucket). Passwords are asked for and hashed
 * here; only the hash goes to R2. Writes are not conditional: run the
 * commands while no child is playing.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { createInterface } from 'node:readline';
import { parseArgs } from 'node:util';
import { hashPassword } from '../functions/_lib/password.ts';
import { rebuildProgress } from '../src/lib/progress/apply.ts';
import {
  formatFile,
  historyKey,
  isLogin,
  parseHistory,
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
import { GRADE_SLUGS } from '../src/params.ts';
import { BUCKETS, deleteObject, getJson, getText, putText, type Target } from './r2.ts';

const MIN_PASSWORD = 6;
const README_KEY = 'README.md';

class UsageError extends Error {}

function fail(message: string): never {
  throw new UsageError(message);
}

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    name: { type: 'string' },
    grade: { type: 'string' },
    avatar: { type: 'string' },
    out: { type: 'string' },
    root: { type: 'string' },
    local: { type: 'boolean', default: false },
    preview: { type: 'boolean', default: false },
    'persist-to': { type: 'string' },
    yes: { type: 'boolean', default: false },
  },
});

const [command, ...args] = positionals;
const target: Target = {
  bucket: values.preview ? BUCKETS.preview : BUCKETS.production,
  local: values.local,
  persistTo: values['persist-to'],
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
  const first = await ask('Heslo: ', true);
  if (first.length < MIN_PASSWORD) fail(`The password needs at least ${MIN_PASSWORD} characters.`);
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

function gradeArg(fallback?: string): string {
  const grade = values.grade ?? fallback;
  if (!grade || !(GRADE_SLUGS as readonly string[]).includes(grade))
    fail(`Give --grade, one of ${GRADE_SLUGS.join(', ')}.`);
  return grade;
}

async function readUsers(): Promise<UsersFile> {
  const raw = await getJson(target, usersKey);
  if (raw === null) return { version: 1, users: {} };
  return parseUsers(raw) ?? fail(`${usersKey} is not valid; fix it first.`);
}

async function readUser(folder: string): Promise<UserFile> {
  const raw = await getJson(target, userKey(folder));
  if (raw === null) fail(`There is no ${userKey(folder)}.`);
  return parseUser(raw) ?? fail(`${userKey(folder)} is not valid; fix it first.`);
}

async function folderOf(login: string): Promise<string> {
  const entry = (await readUsers()).users[login];
  return entry?.folder ?? fail(`There is no user ${login}.`);
}

const put = (key: string, value: unknown) => putText(target, key, formatFile(value));

const README = `# Hravé učení: data

Written by the API and \`scripts/accounts.ts\` (docs/plans/accounts.md, Data).

- \`users.json\`: login name -> folder, active (false: cannot log in).
- \`users/<login>/user.json\`: name, avatar, grade, password hash, sessionVersion
  (raise it to log out every device), failed logins. Edit name, avatar and grade by hand;
  the password only with \`pnpm user:passwd\`.
- \`users/<login>/grade-<id>/progress.json\`: item levels and best results; rebuild it
  from history with \`pnpm user:rebuild <login>\` after a hand edit goes wrong.
- \`users/<login>/grade-<id>/history/<YYYY-MM>.json\`: every game of the month.

Every file has "version": 1. Edit a local copy (\`pnpm data:pull\`) and send it back with
\`pnpm data:push <file>\`, which checks it first.
`;

async function userAdd() {
  const login = loginArg();
  const name = values.name?.trim() || fail('Give --name, the name the child sees ("Anička").');
  const grade = gradeArg();
  const users = await readUsers();
  if (users.users[login]) fail(`User ${login} exists already.`);
  const password = await askPassword();
  const user: UserFile = {
    version: 1,
    login,
    name,
    avatar: values.avatar ?? '',
    grade,
    created: new Date().toISOString(),
    password: await hashPassword(password),
    pin: null,
    sessionVersion: 1,
    failedLogins: 0,
    lockedUntil: null,
  };
  await put(userKey(login), user);
  await put(usersKey, {
    ...users,
    users: { ...users.users, [login]: { folder: login, active: true } },
  });
  if ((await getText(target, README_KEY)) === null)
    await putText(target, README_KEY, README, 'text/markdown; charset=utf-8');
  console.log(`Added ${login} (${name}, grade ${grade}) to ${target.bucket}.`);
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
    lockedUntil: null,
  });
  console.log(`New password for ${user.login}; every device is logged out.`);
}

/** Every key of a user's data that the layout names (R2 has no folders to list). */
async function userKeys(folder: string): Promise<string[]> {
  const keys = [userKey(folder), `users/${folder}/nest.json`];
  for (const grade of GRADE_SLUGS) {
    const raw = await getJson(target, progressKey(folder, grade));
    if (raw === null) continue;
    keys.push(progressKey(folder, grade));
    const months = parseProgress(raw)?.months ?? [];
    for (const month of months) keys.push(historyKey(folder, grade, month));
  }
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
  await put(usersKey, { ...users, users: rest });
  for (const key of await userKeys(entry.folder)) {
    if ((await getText(target, key)) !== null) await deleteObject(target, key);
  }
  console.log(`Removed ${login}.`);
}

/** Months from the account's creation to now (when progress.json cannot say). */
function monthsSince(created: string): string[] {
  const months: string[] = [];
  const d = new Date(`${created.slice(0, 7)}-01T00:00:00.000Z`);
  const end = new Date().toISOString().slice(0, 7);
  while (d.toISOString().slice(0, 7) <= end) {
    months.push(d.toISOString().slice(0, 7));
    d.setUTCMonth(d.getUTCMonth() + 1);
  }
  return months;
}

async function userRebuild() {
  const folder = await folderOf(loginArg());
  const user = await readUser(folder);
  const grade = gradeArg(user.grade);
  const old = parseProgress(await getJson(target, progressKey(folder, grade)));
  const months = [...new Set([...(old?.months ?? []), ...monthsSince(user.created)])].sort();
  const histories: HistoryFile[] = [];
  for (const month of months) {
    const raw = await getJson(target, historyKey(folder, grade, month));
    if (raw === null) continue;
    histories.push(parseHistory(raw) ?? fail(`${historyKey(folder, grade, month)} is not valid.`));
  }
  const progress = rebuildProgress(grade, histories, new Date().toISOString());
  await put(progressKey(folder, grade), progress);
  console.log(
    `Rebuilt ${progressKey(folder, grade)} from ${histories.length} month(s): ${Object.keys(progress.items).length} items.`,
  );
}

async function pullTo(dir: string): Promise<number> {
  const keys = [README_KEY, usersKey];
  const users = await readUsers();
  for (const { folder } of Object.values(users.users)) keys.push(...(await userKeys(folder)));
  let count = 0;
  for (const key of keys) {
    const text = await getText(target, key);
    if (text === null) continue;
    const file = join(dir, ...key.split('/'));
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, text);
    count++;
  }
  return count;
}

async function dataPull() {
  const dir = resolve(values.out ?? 'r2-data');
  console.log(`Pulled ${await pullTo(dir)} files from ${target.bucket} to ${dir}.`);
}

async function dataBackup() {
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  const dir = resolve('backups', `${target.bucket}-${stamp}`);
  console.log(`Backed up ${await pullTo(dir)} files from ${target.bucket} to ${dir}.`);
}

/** The parser a key's file must pass. */
function parserFor(key: string): ((value: unknown) => unknown) | null {
  if (key === usersKey) return parseUsers;
  if (/^users\/[^/]+\/user\.json$/.test(key)) return parseUser;
  if (/^users\/[^/]+\/grade-[^/]+\/progress\.json$/.test(key)) return parseProgress;
  if (/^users\/[^/]+\/grade-[^/]+\/history\/\d{4}-\d{2}\.json$/.test(key)) return parseHistory;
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
    await putText(target, key, text, 'text/markdown; charset=utf-8');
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
        if (!parseUser(await getJson(target, userKey(entry.folder))))
          fail(`users.json names ${login}, whose user.json is missing or invalid.`);
    }
    await put(key, value);
  }
  console.log(`Pushed ${key} to ${target.bucket}.`);
}

const COMMANDS: Record<string, () => Promise<void>> = {
  'user:add': userAdd,
  'user:passwd': userPasswd,
  'user:remove': userRemove,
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
