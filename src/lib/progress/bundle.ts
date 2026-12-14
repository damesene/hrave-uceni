/**
 * The parent view's month (F3): the API sends the stored files as they are,
 * one after another, behind a one-line JSON header naming each part and its
 * length in bytes. So the API parses nothing of the month (a heavy month is
 * megabytes of JSON, far over the free plan's 10 ms of CPU if parsed), and
 * the browser parses and checks each file on its own: a broken day costs
 * only that day. Pure, relative imports only (the Functions bundle it).
 *
 * ```
 * {"version":1,"month":"2026-12","days":[...],"parts":[{"name":"progress","bytes":1234},...]}\n
 * <the bytes of each part, in order>
 * ```
 */

export interface BundlePart {
  /** `progress`, or a history day `YYYY-MM-DD`. */
  name: string;
  bytes: number;
}

export interface BundleHeader {
  version: 1;
  /** `YYYY-MM`. */
  month: string;
  /** Every day the child played, any grade (history/index.json), for the calendar and "Starší". */
  days: string[];
  parts: BundlePart[];
}

export const MONTH_PATTERN = /^\d{4}-(?:0[1-9]|1[0-2])$/;
const NEWLINE = 0x0a;

/** The header line of a bundle whose parts have these lengths (the API streams the parts after it). */
export function bundleHead(
  head: Omit<BundleHeader, 'parts'>,
  parts: readonly BundlePart[],
): Uint8Array {
  const header: BundleHeader = {
    ...head,
    parts: parts.map(({ name, bytes }) => ({ name, bytes })),
  };
  // JSON.stringify never writes a raw newline, so the first one ends the header.
  return new TextEncoder().encode(`${JSON.stringify(header)}\n`);
}

/** The bundle's bytes: the header line, then each part (tests, the fake API). */
export function encodeBundle(
  head: Omit<BundleHeader, 'parts'>,
  parts: readonly { name: string; data: Uint8Array }[],
): Uint8Array {
  const top = bundleHead(
    head,
    parts.map((p) => ({ name: p.name, bytes: p.data.byteLength })),
  );
  const out = new Uint8Array(top.byteLength + parts.reduce((n, p) => n + p.data.byteLength, 0));
  out.set(top, 0);
  let at = top.byteLength;
  for (const p of parts) {
    out.set(p.data, at);
    at += p.data.byteLength;
  }
  return out;
}

function isHeader(value: unknown): value is BundleHeader {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    v.version === 1 &&
    typeof v.month === 'string' &&
    Array.isArray(v.days) &&
    v.days.every((d) => typeof d === 'string') &&
    Array.isArray(v.parts) &&
    v.parts.every(
      (p) =>
        typeof p === 'object' &&
        p !== null &&
        typeof (p as BundlePart).name === 'string' &&
        Number.isSafeInteger((p as BundlePart).bytes) &&
        (p as BundlePart).bytes >= 0,
    )
  );
}

/** The header and each part's text, or null when the bytes are not a bundle. */
export function decodeBundle(
  bytes: Uint8Array,
): { header: BundleHeader; parts: Map<string, string> } | null {
  const end = bytes.indexOf(NEWLINE);
  if (end < 0) return null;
  const decoder = new TextDecoder();
  let header: unknown;
  try {
    header = JSON.parse(decoder.decode(bytes.subarray(0, end)));
  } catch {
    return null;
  }
  if (!isHeader(header)) return null;
  const parts = new Map<string, string>();
  let at = end + 1;
  for (const p of header.parts) {
    if (at + p.bytes > bytes.byteLength) return null;
    parts.set(p.name, decoder.decode(bytes.subarray(at, at + p.bytes)));
    at += p.bytes;
  }
  return at === bytes.byteLength ? { header, parts } : null;
}
