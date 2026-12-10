// «Чертежи»: the catalogue of everything the smithy can make, grouped like the reference screenshot.
// Pure rules, no UI. Categories nobody can fill yet are listed as «скоро».

import { ITEMS, RECIPES, type ItemId, type RecipeDef } from './data';
import { NODE_BY_ID, type TreeNode } from './tree';
import { blueprintAvailable, blueprintNeed, blueprintPrice, canUpgradeBlueprint, isLearned, type GameState } from './state';

export type BlueprintCategory = 'all' | 'inventory' | 'weapons' | 'shields' | 'tools' | 'ceramics' | 'jewelry';

export const BLUEPRINT_CATEGORIES: { id: BlueprintCategory; name: string; soon?: boolean }[] = [
  { id: 'all', name: 'Все' },
  { id: 'inventory', name: 'Инвентарь' },
  { id: 'weapons', name: 'Оружие', soon: true },
  { id: 'shields', name: 'Щиты', soon: true },
  { id: 'tools', name: 'Инструменты' },
  { id: 'ceramics', name: 'Керамика', soon: true },
  { id: 'jewelry', name: 'Украшения', soon: true },
];

/** Which shelf an item lies on. Only finished goods have a blueprint card: materials and ingots (semi-finished) stay out. */
const CATEGORY_OF: Partial<Record<ItemId, BlueprintCategory>> = {
  nails: 'inventory',
  horseshoe: 'inventory',
  knife: 'inventory',
  axe: 'tools',
  hoe: 'tools',
  sickle: 'tools',
  chisel: 'tools',
  mallet: 'tools',
  pitchfork: 'tools',
  shovel: 'tools',
  wood_stool: 'inventory',
  bucket: 'inventory',
  casket: 'inventory',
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
    const known = s.unlocked.includes(recipe.id);
    if (recipe.blueprint && !known) continue; // those wait in «Новый чертёж»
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

/** Blueprints planned for later: their tree node is «скоро», so they stay «Недоступно» for now. */
const FUTURE_BLUEPRINTS: { id: string; name: string; price: number; need: string; material: string }[] = [
  { id: 'f_pick', name: 'Кирка', price: 85, need: 'iron', material: 'железо' },
  { id: 'f_tongs', name: 'Кузнечные клещи', price: 95, need: 'iron', material: 'железо' },
  { id: 'f_scythe', name: 'Коса', price: 120, need: 'iron', material: 'железо' },
  { id: 'f_file', name: 'Напильник', price: 160, need: 'steel', material: 'сталь' },
  { id: 'f_sword', name: 'Меч', price: 400, need: 'steel', material: 'сталь' },
];

/** A card of the «Разблокировать новый чертёж» window. */
export interface UnlockCard {
  key: string;
  name: string;
  price: number;
  /** A blueprint that exists in the game; the planned ones have none. */
  recipe?: RecipeDef;
  item?: ItemId;
  /** The tree node that must be learned first. */
  need: TreeNode;
  available: boolean;
  /** Planned blueprints: what they are made of, in words. */
  material?: string;
}

/** Blueprints still locked: «Доступно» ones can be taken for a point, «Недоступно» wait for a tree node. */
export function unlockCards(s: GameState, available: boolean): UnlockCard[] {
  const cards: UnlockCard[] = [];
  for (const r of RECIPES) {
    if (!r.blueprint || s.unlocked.includes(r.id)) continue;
    cards.push({ key: r.id, name: ITEMS[r.output!].name, price: ITEMS[r.output!].price, recipe: r, item: r.output!, need: blueprintNeed(r), available: blueprintAvailable(s, r) });
  }
  for (const f of FUTURE_BLUEPRINTS) {
    const need = NODE_BY_ID[f.need];
    cards.push({ key: f.id, name: f.name, price: f.price, need, available: isLearned(s, need), material: f.material });
  }
  return cards.filter((c) => c.available === available).sort((a, b) => b.price - a.price);
}
