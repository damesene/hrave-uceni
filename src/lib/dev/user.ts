/**
 * The dev user "Test" (`pnpm dev` only), made in the dev store on first use
 * as `pnpm user:add` makes a user (scripts/accounts.ts). The one place that
 * writes a user.json here: when the account files change shape, only this
 * file follows.
 */
import { hashPassword } from '../../../server/core/password.js';
import { readFile, type Store } from '../../../server/core/store.js';
import type { GradeId } from '#lib/curriculum/grades.js';
import {
  formatFile,
  parseUser,
  parseUsers,
  userKey,
  usersKey,
  type UserFile,
  type UsersFile,
} from '#lib/progress/files.js';

export const DEV_LOGIN = 'test';
export const DEV_PASSWORD = 'test-heslo';
export const DEV_NAME = 'Test';

/** The dev user's file, or null before the first use. */
export async function devUser(store: Store): Promise<UserFile | null> {
  return (await readFile(store, userKey(DEV_LOGIN), parseUser))?.value ?? null;
}

/** Makes the dev user in `grade` unless it exists; its file. */
export async function ensureDevUser(store: Store, grade: GradeId, now: number): Promise<UserFile> {
  const existing = await devUser(store);
  if (existing) return existing;
  const user: UserFile = {
    version: 1,
    login: DEV_LOGIN,
    name: DEV_NAME,
    avatar: '🛠️',
    grade,
    created: new Date(now).toISOString(),
    password: await hashPassword(DEV_PASSWORD),
    pin: null,
    sessionVersion: Math.floor(now / 1000),
    failedLogins: 0,
    lastAttempt: null,
  };
  const users: UsersFile = (await readFile(store, usersKey, parseUsers))?.value ?? {
    version: 1,
    users: {},
  };
  await store.write(userKey(DEV_LOGIN), formatFile(user));
  await store.write(
    usersKey,
    formatFile({
      ...users,
      users: { ...users.users, [DEV_LOGIN]: { folder: DEV_LOGIN, active: true } },
    }),
  );
  return user;
}

/** Removes the dev user's files (its progress, history, wallet), keeping its user.json. */
export async function clearDevData(store: Store & { keys(): string[] }): Promise<void> {
  const keep = userKey(DEV_LOGIN);
  for (const key of store.keys())
    if (key.startsWith(`users/${DEV_LOGIN}/`) && key !== keep) await store.delete(key);
}
