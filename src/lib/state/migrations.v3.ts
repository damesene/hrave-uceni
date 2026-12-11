import type { Migration } from './migrations.js';

// Frozen: a migration must keep doing what it did when it shipped, so it uses
// its own copies of the keys instead of live app code.
const PREFIX = 'hrave-uceni:';
const TARGET = 'hrave-uceni:grade-1:';
/** Settings subjects (`en`, `math`) and the custom selection, as v2 stored them. */
const MOVED = /^hrave-uceni:(en:|math:|custom-words$)/;

/**
 * v2 → v3: settings and the custom selection become per grade (D2, D4). Before
 * grades everything belonged to grade 1, so `hrave-uceni:<name>` moves to
 * `hrave-uceni:grade-1:<name>`. A value already at the target (an earlier run
 * whose version write failed) wins; the old key is removed either way. Other
 * keys (theme, primary language, version) stay global.
 */
export const settingsPerGrade: Migration = {
  to: 3,
  run(storage) {
    for (const key of storage.keys()) {
      if (!MOVED.test(key)) continue;
      const target = TARGET + key.slice(PREFIX.length);
      const value = storage.get(key);
      const keep = value !== null && storage.get(target) === null;
      // Remove first: on a full localStorage this frees most of the space the copy needs.
      storage.remove(key);
      if (keep) storage.set(target, value);
    }
  },
};
