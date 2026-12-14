/**
 * What opens a garden area or a bed column (accounts plan, "Garden v2"): the
 * album of the area's grade (a column of the first area: of the grade it is
 * widened in, `columnAlbumGrade` in seeds.ts), counted as stickers reached and pages complete
 * (`GradeAlbum`). The rules are data (`AREA_TERMS`, `COLUMN_TERMS` in
 * numbers.ts); this says whether one holds and how to say it to a child.
 * Pure, relative imports only.
 *
 * The browser counts a grade's album with its content (`gradeAlbumCount` in
 * `src/lib/state/garden.ts`) and checks before it buys; the API has no
 * content, so it checks order, price and what is open, not the album
 * (decision, plan "Garden v2").
 */
import { AREA_TERMS, COLUMN_TERMS, GARDEN, type AlbumUnlock } from '../economy/numbers.js';

/** A grade's album: stickers reached ("umím" once) and pages with every sticker reached. */
export interface GradeAlbum {
  stickers: number;
  pages: number;
}

export function albumUnlocked(rule: AlbumUnlock, album: GradeAlbum): boolean {
  if (rule.kind === 'album-stickers') return album.stickers >= rule.count;
  if (rule.kind === 'album-pages') return album.pages >= rule.count;
  return true;
}

/** "1. třídy" (after "v albu"). */
const ofGrade = (grade: string) => `${grade}. třídy`;

/** The rule in child words: "Otevře se, až v albu 1. třídy doplníš celou stránku." */
export function albumUnlockText(rule: AlbumUnlock, grade: string): string {
  if (rule.kind === 'album-stickers')
    return rule.count === 1
      ? `Otevře se, až v albu ${ofGrade(grade)} získáš první nálepku.`
      : `Otevře se, až v albu ${ofGrade(grade)} získáš ${rule.count} nálepek.`;
  if (rule.kind === 'album-pages')
    return rule.count === 1
      ? `Otevře se, až v albu ${ofGrade(grade)} doplníš celou stránku.`
      : `Otevře se, až v albu ${ofGrade(grade)} doplníš ${rule.count} celé stránky.`;
  return '';
}

/** The terms of the next column of an area with `columns` open, or null at the most. */
export const nextColumn = (columns: number) =>
  columns >= GARDEN.maxColumns ? null : { number: columns + 1, ...COLUMN_TERMS[columns + 1] };

export { AREA_TERMS };
