import { selectionToIds } from './migrations.v2.js';
import { settingsPerGrade } from './migrations.v3.js';
import { KEY_PREFIX, type KeyValueStorage } from './storage.js';

/** Version of the stored data. A missing key means version 1 (the app before this runner). */
export const VERSION_KEY = `${KEY_PREFIX}storage-version`;

export interface Migration {
  /** The version the data has after this step. */
  to: number;
  /** Moves data from version `to - 1` to `to`. May throw: the runner goes on. */
  run(storage: KeyValueStorage): void;
}

/** Ordered steps. */
export const MIGRATIONS: Migration[] = [selectionToIds, settingsPerGrade];

function storedVersion(storage: KeyValueStorage): number {
  try {
    const raw = storage.get(VERSION_KEY);
    const stored = raw === null ? 1 : Number(raw);
    return Number.isInteger(stored) && stored >= 1 ? stored : 1;
  } catch {
    return 1;
  }
}

/**
 * Brings stored data up to the newest version. Never throws: a failing step is
 * skipped (its data falls back to defaults when read) and the version is always
 * written, so the app always starts and a broken step never runs twice.
 * Keys outside the app's prefix are never touched.
 */
export function migrate(storage: KeyValueStorage, migrations: Migration[] = MIGRATIONS): number {
  const latest = migrations.reduce((v, m) => Math.max(v, m.to), 1);
  const current = storedVersion(storage);

  for (const migration of [...migrations].sort((a, b) => a.to - b.to)) {
    if (migration.to <= current) continue;
    try {
      migration.run(storage);
    } catch (error) {
      console.warn(`Storage migration to v${migration.to} failed`, error);
    }
  }

  const final = Math.max(current, latest);
  try {
    storage.set(VERSION_KEY, String(final));
  } catch {
    // The storage wrapper does not throw; this only guards custom storages.
  }
  return final;
}
