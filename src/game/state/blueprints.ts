// Blueprint quality: ideas buy a better drawing of an item, which raises what the item sells for.
// Every blueprint starts at «Обычное» (QUALITY_NAMES[1]); each step goes one name up.

import { BP_MAX_LEVEL, BP_PRICE_MULT, BP_UNLOCK_COST, BP_UPGRADE_COST, ITEMS, QUALITY_NAMES, RECIPES, RECIPE_BY_ID, type ItemId, type Quality, type RecipeDef } from '../data';
import { emit } from '../events';
import { NODE_BY_ID, type TreeNode } from '../tree';
import { log } from './inventory';
import { isLearned } from './tree';
import type { GameState } from './types';

function recipeOfItem(item: ItemId): RecipeDef | undefined {
  return RECIPES.find((r) => r.output === item);
}

export const blueprintLevel = (s: GameState, recipeId: string) => s.blueprintLevel[recipeId] ?? 0;

/** Quality grade every piece of this item comes out with: set by its blueprint, not by the smith's experience. */
export function itemQuality(s: GameState, item: ItemId): Quality {
  const r = recipeOfItem(item);
  return (1 + (r ? blueprintLevel(s, r.id) : 0)) as Quality;
}

/** Can the smithy make this order's item in the quality the customer wants? (Else the blueprint needs improving.) */
export const canMeetQuality = (s: GameState, o: { item: ItemId; minQuality: number }) => itemQuality(s, o.item) >= o.minQuality;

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
  if (!s.unlocked.includes(r.id)) return null;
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

// «Новый чертёж»: a blueprint that is not a tree skill is unlocked for a point once the tree node it needs is learned.

/** The tree node a blueprint waits for. */
export const blueprintNeed = (r: RecipeDef): TreeNode => NODE_BY_ID[r.blueprint!.need];

/** Available: the node is learned and the blueprint not yet unlocked. A point is needed to take it. */
export function blueprintAvailable(s: GameState, r: RecipeDef) {
  return !!r.blueprint && !s.unlocked.includes(r.id) && isLearned(s, blueprintNeed(r));
}

export function canUnlockBlueprint(s: GameState, r: RecipeDef) {
  return blueprintAvailable(s, r) && s.bpPoints >= BP_UNLOCK_COST;
}

export function unlockBlueprint(s: GameState, recipeId: string) {
  const r = RECIPE_BY_ID[recipeId];
  if (!r || !canUnlockBlueprint(s, r)) return false;
  s.bpPoints -= BP_UNLOCK_COST;
  s.unlocked.push(r.id);
  log(s, `Разблокирован чертёж: ${r.name}.`);
  emit({ type: 'unlock' });
  return true;
}
