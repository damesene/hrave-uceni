export const MATH_BASE = '/math';

export function mathUrl(...segments: string[]): string {
  return MATH_BASE + (segments.length ? '/' + segments.join('/') : '');
}
