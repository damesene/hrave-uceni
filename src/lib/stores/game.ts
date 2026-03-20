import { writable } from 'svelte/store';
import type { Category } from '$lib/data/words';

/** Base URL path for the anglictina app. */
export const APP_BASE = '/anglictina';

/** Loaded categories — populated once in root layout. */
export const categories = writable<Category[]>([]);

/** Find a category by ID from the loaded list. */
export function findCategory(id: string, cats: Category[]): Category | undefined {
  return cats.find(c => c.id === id);
}

/** Build a URL path within the anglictina app. */
export function appUrl(...segments: string[]): string {
  return APP_BASE + (segments.length ? '/' + segments.join('/') : '');
}
