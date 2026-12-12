import { gameDef, type MathSection } from '#lib/curriculum/games.js';
import { requireGame } from '#lib/grade-guard.js';
import { routes, type Grade } from '#lib/routes.js';

/**
 * A math section: enabled in the grade (D6), its header goes back to the grade's
 * math menu and shows the section's icon before its name.
 */
export const mathSection =
  (section: MathSection, subtitle: string) =>
  ({ params }: { params: { grade: Grade } }) => {
    requireGame(params.grade, 'math', section);
    return {
      back: routes.math.home(params.grade),
      subtitle,
      subtitleIcon: gameDef('math', section).icon,
    };
  };
