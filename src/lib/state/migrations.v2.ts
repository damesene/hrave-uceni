import type { Migration } from './migrations.js';

// Frozen: a migration must keep doing what it did when it shipped, so it uses
// its own copies of the key and helpers instead of live app code.
const KEY = 'hrave-uceni:custom-words';
const slug = (en: string) => en.trim().toLowerCase().replace(/\s+/g, '-');

/**
 * v1 → v2: the custom selection was a list of whole words; it becomes a list of
 * word ids. Grade-1 ids are exactly the slugs of the English text, so no content
 * is needed here. A list of strings is already v2 (the version write may have
 * failed after an earlier run) and is kept. Anything else is dropped.
 */
export const selectionToIds: Migration = {
  to: 2,
  run(storage) {
    const raw = storage.get(KEY);
    if (raw === null) return;
    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      storage.remove(KEY);
      return;
    }
    if (!Array.isArray(data)) {
      storage.remove(KEY);
      return;
    }
    const ids = data
      .map((item: unknown) => {
        if (typeof item === 'string') return item;
        const en = (item as { en?: unknown } | null)?.en;
        return typeof en === 'string' && en.trim() !== '' ? slug(en) : '';
      })
      .filter((id) => id !== '');
    storage.set(KEY, JSON.stringify([...new Set(ids)]));
  },
};
