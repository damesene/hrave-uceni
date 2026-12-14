/**
 * The store in a folder (a server of our own, or `--dir` in the owner's
 * scripts): each key a file under `root` with the same path, so the folder
 * has the bucket's layout (`users/anicka/user.json`). A write goes to a
 * temporary file and is renamed over the old one (atomic: a reader sees the
 * old or the new file, never half); the version is a hash of the content; a
 * conditional write holds a per-key lock in this process, so two requests
 * never both win. One process per folder (several would need a file lock).
 */
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';
import type { Store, Version, WriteCondition } from './core/store.js';

const KEY_PATTERN = /^[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*$/;

const versionOf = (text: string): Version =>
  createHash('sha256').update(text).digest('base64url').slice(0, 22);

const isMissing = (e: unknown) => (e as { code?: string }).code === 'ENOENT';

export function fsStore(root: string): Store & { list(prefix: string): Promise<string[]> } {
  const locks = new Map<string, Promise<unknown>>();

  function pathOf(key: string): string {
    if (!KEY_PATTERN.test(key) || key.split('/').some((p) => p === '.' || p === '..'))
      throw new Error(`not a store key: ${key}`);
    return join(root, ...key.split('/'));
  }

  /** Runs `task` after every earlier task on the same key. */
  function locked<T>(key: string, task: () => Promise<T>): Promise<T> {
    const before = locks.get(key) ?? Promise.resolve();
    const run = before.then(task, task);
    const tail = run.catch(() => {});
    locks.set(key, tail);
    void tail.then(() => {
      if (locks.get(key) === tail) locks.delete(key);
    });
    return run;
  }

  async function read(key: string) {
    try {
      const text = await readFile(pathOf(key), 'utf8');
      return { text, version: versionOf(text) };
    } catch (e) {
      if (isMissing(e)) return null;
      throw e;
    }
  }

  return {
    read,
    async write(key: string, text: string, condition?: WriteCondition) {
      const path = pathOf(key);
      return locked(key, async () => {
        if (condition) {
          const current = await read(key);
          if ('ifAbsent' in condition && current) return null;
          if ('ifVersion' in condition && current?.version !== condition.ifVersion) return null;
        }
        await mkdir(dirname(path), { recursive: true });
        const temp = `${path}.${randomBytes(6).toString('hex')}.tmp`;
        try {
          await writeFile(temp, text);
          await rename(temp, path);
        } catch (e) {
          await rm(temp, { force: true });
          throw e;
        }
        return versionOf(text);
      });
    },
    async delete(key: string) {
      const path = pathOf(key);
      await locked(key, () => rm(path, { force: true }));
    },
    async list(prefix: string) {
      let names: string[];
      try {
        names = (await readdir(root, { recursive: true, withFileTypes: true }))
          .filter((d) => d.isFile() && !d.name.endsWith('.tmp'))
          .map((d) => relative(root, join(d.parentPath, d.name)).split(sep).join('/'));
      } catch (e) {
        if (isMissing(e)) return [];
        throw e;
      }
      return names.filter((k) => k.startsWith(prefix) && KEY_PATTERN.test(k)).sort();
    },
  };
}
