import { GRADE, routes } from '#lib/routes.js';

/** Header of a math section page: back to the math menu (Phase 2 makes it grade-aware here). */
export const mathSection = (subtitle: string) => () => ({
  back: routes.math.home(GRADE),
  subtitle,
});
