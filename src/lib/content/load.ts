import { error } from '@sveltejs/kit';

/** Turns parsed JSON into typed content, or throws with the first problem found. */
export type Validator<T> = (data: unknown) => T;

/**
 * Fetches a content file in a `load` function and validates it. A missing,
 * unreadable or invalid file is an error page (500) naming the file, never
 * a half-working game.
 */
export async function loadContent<T>(
  fetch: typeof globalThis.fetch,
  path: string,
  validate: Validator<T>,
): Promise<T> {
  let data: unknown;
  try {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    data = await response.json();
  } catch (e) {
    console.error(`Content ${path} could not be loaded`, e);
    error(500, `Obsah se nepodařilo načíst (${path}).`);
  }
  try {
    return validate(data);
  } catch (e) {
    console.error(`Content ${path} is invalid`, e);
    error(500, `Obsah je poškozený (${path}).`);
  }
}
