import type { CauldronRecipe } from '#lib/content/types.js';
import type { CauldronIngredientCount } from '#lib/curriculum/settings.js';
import { pick, shuffle, type Random } from '#lib/utils.js';

export interface CauldronAmounts {
  recipe: CauldronRecipe;
  /** Amount of each recipe ingredient, in recipe order; every amount ≥ 1. */
  amounts: number[];
  total: number;
  /** The ingredient whose amount the child works out. */
  unknownIdx: number;
}

/**
 * A recipe (with `ingredientCount` ingredients, 0 = any) and amounts that add
 * up to a total in ings + 1 .. maxNum, both ends included. The settings keep
 * maxNum ≥ 5, so every recipe (2 to 4 ingredients) fits.
 */
export function cauldronAmounts(
  recipes: readonly CauldronRecipe[],
  ingredientCount: CauldronIngredientCount,
  maxNum: number,
  random: Random = Math.random,
): CauldronAmounts {
  const matching = recipes.filter(
    (r) => ingredientCount === 0 || r.ings.length === ingredientCount,
  );
  // The validator guarantees recipes with 2, 3 and 4 ingredients.
  if (matching.length === 0)
    throw new Error(`cauldron: no recipe with ${ingredientCount} ingredients`);
  const recipe = pick(matching, random);
  const n = recipe.ings.length;
  const lowest = n + 1;
  if (maxNum < lowest) throw new Error(`cauldron: max ${maxNum} is below ${lowest}`);
  const total = lowest + Math.floor(random() * (maxNum - lowest + 1));

  const amounts = new Array<number>(n).fill(1);
  let pool = total - n;
  for (let i = 0; i < n - 1 && pool > 0; i++) {
    const give = Math.floor(random() * (pool + 1));
    amounts[i] += give;
    pool -= give;
  }
  amounts[n - 1] += pool;

  return {
    recipe,
    amounts: shuffle(amounts, random),
    total,
    unknownIdx: Math.floor(random() * n),
  };
}
