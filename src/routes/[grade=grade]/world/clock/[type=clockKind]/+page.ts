import { KIND_NAMES } from '#lib/curriculum/games.js';
import { requireVariant } from '#lib/grade-guard.js';
import { routes } from '#lib/routes.js';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ params, parent }) => {
  requireVariant(params.grade, 'world', 'clock', params.type);
  const section = (await parent()).subtitle;
  return {
    // A game: the plain sky, no motif (SubjectLayout).
    play: true,
    back: routes.world.section(params.grade, 'clock'),
    // "Kolik je hodin? · ručičkové hodiny": the title ends in "?", so a colon (as in "Pyramidy:
    // Sčítání") would read badly; the header's own separator is used instead.
    subtitle: `${section} · ${KIND_NAMES[params.type].toLocaleLowerCase('cs')}`,
  };
};
