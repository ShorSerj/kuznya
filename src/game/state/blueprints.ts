// Blueprint quality: ideas buy a better drawing of an item, which raises what the item sells for.
// Every blueprint starts at «Обычное» (QUALITY_NAMES[1]); each step goes one name up.

import { BP_MAX_LEVEL, BP_PRICE_MULT, BP_UPGRADE_COST, ITEMS, QUALITY_NAMES, RECIPES, type ItemId, type RecipeDef } from '../data';
import { emit } from '../events';
import { log } from './inventory';
import type { GameState } from './types';

function recipeOfItem(item: ItemId): RecipeDef | undefined {
  return RECIPES.find((r) => r.output === item);
}

export const blueprintLevel = (s: GameState, recipeId: string) => s.blueprintLevel[recipeId] ?? 0;

/** Name of the blueprint's quality at a level («Обычное»...). */
export const blueprintQualityName = (level: number) => QUALITY_NAMES[1 + level];

/** Base price of an item (normal quality) with its blueprint's improvement, before craft quality. */
export function blueprintPrice(s: GameState, item: ItemId) {
  const r = recipeOfItem(item);
  const lvl = r ? blueprintLevel(s, r.id) : 0;
  return ITEMS[item].price * BP_PRICE_MULT[lvl];
}

/** Ideas the next improvement costs; null at the top or when the blueprint is not learned. */
export function blueprintUpgradeCost(s: GameState, r: RecipeDef): number | null {
  const lvl = blueprintLevel(s, r.id);
  if (!r.output || lvl >= BP_MAX_LEVEL) return null;
  if (r.unlockCost > 0 && !s.unlocked.includes(r.id)) return null;
  return BP_UPGRADE_COST[lvl];
}

/** The green arrow: an improvement exists and there are enough ideas for it. */
export function canUpgradeBlueprint(s: GameState, r: RecipeDef) {
  const cost = blueprintUpgradeCost(s, r);
  return cost !== null && s.knowledge >= cost;
}

export function upgradeBlueprint(s: GameState, recipeId: string) {
  const r = RECIPES.find((x) => x.id === recipeId);
  if (!r || !canUpgradeBlueprint(s, r)) return false;
  s.knowledge -= blueprintUpgradeCost(s, r)!;
  s.blueprintLevel[r.id] = blueprintLevel(s, r.id) + 1;
  log(s, `Чертёж «${ITEMS[r.output!].name}» улучшен: ${blueprintQualityName(s.blueprintLevel[r.id])} качество.`);
  emit({ type: 'unlock' });
  return true;
}
