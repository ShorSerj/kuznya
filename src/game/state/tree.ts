// «Дерево мастерства» rules: which node is learned, which can be learned now,
// learning one, and the milestone that pays ideas (tree.ts holds the data).

import { BP_POINTS_PER_SKILL, ITEMS, RECIPE_BY_ID, UPGRADES, QUALITY_NAMES, type ItemId } from '../data';
import { emit } from '../events';
import { NODE_BY_ID, TREE, goalAt, type TreeNode } from '../tree';
import { buyUpgrade, unlock } from './actions';
import { openHelpers } from './helpers';
import { giveSmelter } from './layout';
import { log } from './inventory';
import { ideasWord } from './jobs';
import { canUnlock } from './rules';
import type { GameState, Rng } from './types';

export type NodeState = 'learned' | 'open' | 'locked' | 'soon';

export function isLearned(s: GameState, n: TreeNode) {
  if (n.kind === 'base') return true;
  if (n.kind === 'recipe') return s.unlocked.includes(n.recipe!);
  if (n.kind === 'upgrade') return s.upgrades.includes(n.upgrade!);
  return false;
}

/** What it costs: ideas for a recipe, coins for an upgrade. */
export function nodeCost(n: TreeNode): { ideas: number; coins: number } {
  if (n.kind === 'recipe') return { ideas: RECIPE_BY_ID[n.recipe!].unlockCost, coins: 0 };
  if (n.kind === 'upgrade') return { ideas: 0, coins: UPGRADES.find((u) => u.id === n.upgrade)!.cost };
  return { ideas: 0, coins: 0 };
}

/** Why it cannot be learned now, or null when it can. */
export function nodeBlocker(s: GameState, n: TreeNode): string | null {
  if (isLearned(s, n)) return 'Уже изучено';
  if (n.kind === 'soon' || n.kind === 'base') return 'Скоро';
  const first = n.after.map((id) => NODE_BY_ID[id]).find((p) => !isLearned(s, p));
  if (first) return `Сначала «${first.name}»`;
  const c = nodeCost(n);
  if (s.knowledge < c.ideas) return 'Не хватает идей';
  if (s.coins < c.coins) return 'Не хватает монет';
  if (n.kind === 'recipe' && !canUnlock(s, RECIPE_BY_ID[n.recipe!])) return 'Пока нельзя';
  return null;
}

/** learned: green; open: its parents are learned (it may still cost more than we have); locked; soon. */
export function nodeState(s: GameState, n: TreeNode): NodeState {
  if (isLearned(s, n)) return 'learned';
  if (n.kind === 'soon') return 'soon';
  return n.after.every((id) => isLearned(s, NODE_BY_ID[id])) ? 'open' : 'locked';
}

/** «Число навыков, которые можно разблокировать»: nodes learnable right now. */
export function learnableCount(s: GameState) {
  return TREE.filter((n) => nodeBlocker(s, n) === null).length;
}

export function learnNode(s: GameState, id: string) {
  const n = NODE_BY_ID[id];
  if (!n || nodeBlocker(s, n) !== null) return false;
  if (n.kind === 'recipe') return unlock(s, n.recipe!);
  if (n.kind === 'upgrade') return buyUpgrade(s, n.upgrade!);
  return false;
}

/** The current milestone's text, as the banner shows it: words before, the bold word, words after. */
export function goalText(i: number): [string, string, string] {
  const g = goalAt(i);
  if (g.kind === 'orders') return ['Выполнение ', 'заказов', ' торговцев'];
  const q = QUALITY_NAMES[g.min ?? 1].toLowerCase();
  // «обычное» -> «обычного»: the adjective in the genitive
  return ['Изготовление предметов ', q.replace(/ое$/, 'ого'), ' или более высокого качества'];
}

/** Counts a finished piece toward the milestone (only things that have a quality). */
export function goalPiece(s: GameState, item: ItemId, quality: number, n = 1) {
  const g = goalAt(s.goal.i);
  if (g.kind === 'quality' && ITEMS[item].hasQuality && quality >= (g.min ?? 1)) advanceGoal(s, n);
}

/** Counts a completed order toward the milestone. */
export function goalOrder(s: GameState) {
  if (goalAt(s.goal.i).kind === 'orders') advanceGoal(s, 1);
}

function advanceGoal(s: GameState, n: number) {
  const g = goalAt(s.goal.i);
  s.goal.n += n;
  if (s.goal.n < g.n) return;
  s.knowledge += g.ideas;
  log(s, `Цель достигнута: +${g.ideas} ${ideasWord(g.ideas)}.`);
  emit({ type: 'unlock' });
  s.goal = { i: s.goal.i + 1, n: 0 };
}

/** Playtest (TREE_OPEN): every implemented node (recipes, upgrades) learned for free; «скоро» nodes stay grey. */
export function openTree(s: GameState, rng: Rng = Math.random) {
  for (const n of TREE) {
    if (n.kind === 'recipe' && !s.unlocked.includes(n.recipe!)) {
      s.unlocked.push(n.recipe!);
      s.bpPoints += BP_POINTS_PER_SKILL;
    }
    if (n.kind === 'upgrade' && !s.upgrades.includes(n.upgrade!)) {
      s.upgrades.push(n.upgrade!);
      s.bpPoints += BP_POINTS_PER_SKILL;
    }
  }
  giveSmelter(s);
  openHelpers(s, rng);
  return s;
}
