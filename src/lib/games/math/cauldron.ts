import type { CauldronCustomer, CauldronIngredient, CauldronRecipe } from '#lib/content/types.js';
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

/** Where a cauldron round is: known ingredients drop in, the child weighs, brews, sees the result. */
export type CauldronPhase = 'intro' | 'playing' | 'brewing' | 'feedback' | 'done';
/** How a brew turned out: the exact amount, close (off by 1 or 2), or far off. */
export type BrewKind = 'perfect' | 'weak' | 'explosion';

export interface CauldronIngredientRow {
  name: string;
  emoji: string;
  color: string;
  /** Null for the ingredient the child weighs. */
  amount: number | null;
}

export interface CauldronRound {
  recipeName: string;
  customerName: string;
  customerLine: string;
  customerEmoji: string;
  total: number;
  ingredients: CauldronIngredientRow[];
  correctAnswer: number;
  unknownIdx: number;
}

/** A round from drawn amounts and a customer's story (`{potion}` becomes the recipe name). */
export function cauldronRound(
  { recipe, amounts, total, unknownIdx }: CauldronAmounts,
  ingredients: readonly CauldronIngredient[],
  story: { speaker: CauldronCustomer; template: string },
): CauldronRound {
  return {
    recipeName: recipe.name,
    customerName: story.speaker.name,
    customerLine: story.template.replace('{potion}', recipe.name),
    customerEmoji: story.speaker.emoji,
    total,
    ingredients: recipe.ings.map((id, i) => {
      // The validator guarantees every recipe ingredient exists.
      const ing = ingredients.find((x) => x.id === id)!;
      return { ...ing, amount: i === unknownIdx ? null : amounts[i] };
    }),
    correctAnswer: amounts[unknownIdx],
    unknownIdx,
  };
}

/** The result of brewing `measured` grams when `answer` was right. */
export function brewKind(measured: number, answer: number): BrewKind {
  const diff = Math.abs(measured - answer);
  return diff === 0 ? 'perfect' : diff <= 2 ? 'weak' : 'explosion';
}

/**
 * The liquid in an empty cauldron. Light water pre-blended with the dark
 * cauldron interior (#14121e at 40%), so the opaque colour looks like
 * semi-transparent water in a dark vessel.
 */
export const WATER_COLOR = '#7891a4';

function hexToRgb(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

/** The average of `#rrggbb` colours, each channel rounded. */
export function mixColors(hexColors: readonly string[]): string {
  const rgbs = hexColors.map(hexToRgb);
  const sum = rgbs.reduce(
    (acc, [r, g, b]) => [acc[0] + r, acc[1] + g, acc[2] + b] as [number, number, number],
    [0, 0, 0] as [number, number, number],
  );
  const avg = sum.map((v) => Math.round(v / rgbs.length));
  return '#' + avg.map((v) => v.toString(16).padStart(2, '0')).join('');
}

/**
 * The liquid colour: water mixed with what is in the pot. `knownIn` is how
 * many known ingredients (recipe order, the unknown skipped) have dropped in;
 * `unknownIn` adds the weighed one.
 */
export function liquidColor(
  ingredients: readonly { color: string }[],
  unknownIdx: number,
  knownIn: number,
  unknownIn: boolean,
): string {
  const known = ingredients.filter((_, i) => i !== unknownIdx).slice(0, knownIn);
  const colors = [WATER_COLOR, ...known.map((ing) => ing.color)];
  if (unknownIn) colors.push(ingredients[unknownIdx].color);
  return mixColors(colors);
}
