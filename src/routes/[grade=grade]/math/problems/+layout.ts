import { mathSection } from '#lib/math-section.js';
import type { LayoutLoad } from './$types';

/** A math section: its pages go back to the math menu, its games to this section. */
export const load: LayoutLoad = mathSection('problems', '🧮 Příklady');
