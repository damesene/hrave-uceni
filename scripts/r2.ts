/**
 * The R2 bucket from the owner's machine, through `wrangler r2 object`
 * (the same login as `wrangler login`; nothing is stored here), as a
 * `Store` (server/core/store.ts) like every other. `--local` works on the
 * local copy that `wrangler pages dev` uses (.wrangler/state), `--preview`
 * on the previews' bucket.
 *
 * wrangler has no conditional put and no listing: a conditional write here
 * reads, compares and writes (not atomic: the scripts run while no child
 * plays), and this store has no `list`.
 */
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { Store } from '../server/core/store.ts';

const run = promisify(execFile);

export const BUCKETS = {
  production: 'hrave-uceni-data',
  preview: 'hrave-uceni-data-preview',
} as const;

export interface Target {
  bucket: string;
  local: boolean;
  /** Where local data lives (`wrangler pages dev --persist-to`); the default is wrangler's. */
  persistTo?: string;
}

const WRANGLER = join(import.meta.dirname, '..', 'node_modules', '.bin', 'wrangler');

function flags(target: Target): string[] {
  if (!target.local) return ['--remote'];
  return target.persistTo ? ['--local', '--persist-to', target.persistTo] : ['--local'];
}

async function wrangler(args: string[]): Promise<{ stdout: string; stderr: string }> {
  return run(WRANGLER, args, {
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, WRANGLER_HIDE_BANNER: 'true', WRANGLER_SEND_METRICS: 'false' },
  });
}

const isMissing = (text: string) => /does not exist|not found|NoSuchKey/i.test(text);

/** The object's text, or null when there is none. */
async function getText(target: Target, key: string): Promise<string | null> {
  try {
    const { stdout } = await wrangler([
      'r2',
      'object',
      'get',
      `${target.bucket}/${key}`,
      '--pipe',
      ...flags(target),
    ]);
    return stdout;
  } catch (e) {
    const err = e as { stderr?: string; stdout?: string; message: string };
    if (isMissing(`${err.stderr ?? ''}${err.stdout ?? ''}${err.message}`)) return null;
    throw e;
  }
}

const contentType = (key: string) =>
  key.endsWith('.md') ? 'text/markdown; charset=utf-8' : 'application/json; charset=utf-8';

async function putText(target: Target, key: string, text: string): Promise<void> {
  const dir = await mkdtemp(join(tmpdir(), 'hrave-uceni-r2-'));
  try {
    const file = join(dir, 'object');
    await writeFile(file, text);
    await wrangler([
      'r2',
      'object',
      'put',
      `${target.bucket}/${key}`,
      '--file',
      file,
      '--content-type',
      contentType(key),
      ...flags(target),
    ]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function deleteObject(target: Target, key: string): Promise<void> {
  await wrangler(['r2', 'object', 'delete', `${target.bucket}/${key}`, ...flags(target)]);
}

const versionOf = (text: string) =>
  createHash('sha256').update(text).digest('base64url').slice(0, 22);

/** The bucket as a store, through wrangler. */
export function wranglerStore(target: Target): Store {
  async function read(key: string) {
    const text = await getText(target, key);
    return text === null ? null : { text, version: versionOf(text) };
  }
  return {
    read,
    async write(key, text, condition) {
      if (condition) {
        const current = await read(key);
        if ('ifAbsent' in condition && current) return null;
        if ('ifVersion' in condition && current?.version !== condition.ifVersion) return null;
      }
      await putText(target, key, text);
      return versionOf(text);
    },
    delete: (key) => deleteObject(target, key),
  };
}
