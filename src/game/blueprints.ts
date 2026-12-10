// «Чертежи»: the catalogue of everything the smithy can make, grouped like the reference screenshot.
// Pure rules, no UI. Categories nobody can fill yet are listed as «скоро».

import { ITEMS, MASTERY_CRAFTS, RECIPES, type ItemId, type RecipeDef } from './data';
import type { GameState } from './state';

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
  /** Crafts still needed to master it (0 once mastered, and for smelting). */
  toMaster: number;
}

export function blueprintCards(s: GameState, category: BlueprintCategory, sort: BlueprintSort): BlueprintCard[] {
  const cards: BlueprintCard[] = [];
  for (const recipe of RECIPES) {
    if (!recipe.output) continue; // the engineering blueprint makes ideas, not an item
    const cat = CATEGORY_OF[recipe.output];
    if (!cat || (category !== 'all' && cat !== category)) continue;
    const known = recipe.unlockCost === 0 || s.unlocked.includes(recipe.id);
    const toMaster = recipe.level === 0 ? 0 : Math.max(0, MASTERY_CRAFTS - (s.mastery[recipe.id] ?? 0));
    cards.push({ recipe, item: recipe.output, category: cat, known, toMaster });
  }
  const by = {
    price: (a: BlueprintCard, b: BlueprintCard) => ITEMS[b.item].price - ITEMS[a.item].price,
    name: (a: BlueprintCard, b: BlueprintCard) => ITEMS[a.item].name.localeCompare(ITEMS[b.item].name, 'ru'),
    level: (a: BlueprintCard, b: BlueprintCard) => a.recipe.level - b.recipe.level,
  }[sort];
  // known blueprints first, the unlearned ones after them
  return cards.sort((a, b) => Number(b.known) - Number(a.known) || by(a, b));
}
