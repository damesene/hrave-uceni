// Data lives in static/cauldron.json — no compiled-in fallback.
export interface CauldronIngredient {
  id: string;
  name: string;
  emoji: string;
  color: string;
}
export interface CauldronRecipe {
  name: string;
  ings: string[];
}
export interface CauldronCustomer {
  name: string;
  emoji: string;
  templates: string[];
}
export interface CauldronData {
  ingredients: CauldronIngredient[];
  recipes: CauldronRecipe[];
  customers: CauldronCustomer[];
}
