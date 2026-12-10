// «Чертежи»: the catalogue of everything the smithy can make, grouped like the reference screenshot.
// Pure rules, no UI. Categories nobody can fill yet are listed as «скоро».

import { ITEMS, RECIPES, type ItemId, type RecipeDef } from './data';
import { blueprintPrice, canUpgradeBlueprint, type GameState } from './state';

export type BlueprintCategory = 'all' | 'ingots' | 'inventory' | 'weapons' | 'shields' | 'tools' | 'ceramics' | 'jewelry';

export const BLUEPRINT_CATEGORIES: { id: BlueprintCategory; name: string; soon?: boolean }[] = [
  { id: 'all', name: 'Все' },
  { id: 'ingots', name: 'Слитки' },
  { id: 'inventory', name: 'Инвентарь' },
  { id: 'weapons', name: 'Оружие', soon: true },
  { id: 'shields', name: 'Щиты', soon: true },
  { id: 'tools', name: 'Инструменты' },
  { id: 'ceramics', name: 'Керамика', soon: true },
  { id: 'jewelry', name: 'Украшения', soon: true },
];

/** Which shelf an item lies on. Raw materials have no blueprint. */
const CATEGORY_OF: Partial<Record<ItemId, BlueprintCategory>> = {
  copper_ingot: 'ingots',
  bronze_ingot: 'ingots',
  nails: 'inventory',
  horseshoe: 'inventory',
  knife: 'inventory',
  axe: 'tools',
};

export type BlueprintSort = 'price' | 'name' | 'level';

export interface BlueprintCard {
  recipe: RecipeDef;
  item: ItemId;
  category: BlueprintCategory;
  /** Learned in «Развитие» (or known from the start). */
  known: boolean;
  /** An improvement is on offer and the ideas for it are there: the green arrow. */
  canUpgrade: boolean;
  /** Base price with the blueprint's improvement. */
  price: number;
}

export function blueprintCards(s: GameState, category: BlueprintCategory, sort: BlueprintSort): BlueprintCard[] {
  const cards: BlueprintCard[] = [];
  for (const recipe of RECIPES) {
    if (!recipe.output) continue; // the engineering blueprint makes ideas, not an item
    const cat = CATEGORY_OF[recipe.output];
    if (!cat || (category !== 'all' && cat !== category)) continue;
    const known = recipe.unlockCost === 0 || s.unlocked.includes(recipe.id);
    cards.push({ recipe, item: recipe.output, category: cat, known, canUpgrade: canUpgradeBlueprint(s, recipe), price: Math.round(blueprintPrice(s, recipe.output)) });
  }
  const by = {
    price: (a: BlueprintCard, b: BlueprintCard) => b.price - a.price,
    name: (a: BlueprintCard, b: BlueprintCard) => ITEMS[a.item].name.localeCompare(ITEMS[b.item].name, 'ru'),
    level: (a: BlueprintCard, b: BlueprintCard) => a.recipe.level - b.recipe.level,
  }[sort];
  // known blueprints first, the unlearned ones after them
  return cards.sort((a, b) => Number(b.known) - Number(a.known) || by(a, b));
}
