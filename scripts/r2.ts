/**
 * The R2 bucket from the owner's machine, through `wrangler r2 object`
 * (the same login as `wrangler login`; nothing is stored here). `--local`
 * works on the local copy that `wrangler pages dev` uses (.wrangler/state),
 * `--preview` on the previews' bucket.
 */
import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

export const BUCKETS = { production: 'hrave-uceni-data', preview: 'hrave-uceni-preview' } as const;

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
export async function getText(target: Target, key: string): Promise<string | null> {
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

export async function getJson(target: Target, key: string): Promise<unknown> {
  const text = await getText(target, key);
  return text === null ? null : JSON.parse(text);
}

export async function putText(
  target: Target,
  key: string,
  text: string,
  contentType = 'application/json; charset=utf-8',
): Promise<void> {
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
      contentType,
      ...flags(target),
    ]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function deleteObject(target: Target, key: string): Promise<void> {
  await wrangler(['r2', 'object', 'delete', `${target.bucket}/${key}`, ...flags(target)]);
}
