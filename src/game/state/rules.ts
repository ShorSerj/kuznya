// Pure rule checks and formulas: mastery, quality, step times, unlocking.

import { moodFactor } from './mood';
import {
  AIR_COOL, LINING_SPEED, MATERIALS, MINIGAMES, MASTERY_CRAFTS, MASTERY_SKILL_GAP, RECIPES, RECIPE_BY_ID, SHOP, SHOP_AFTER, type ItemId, type Quality, type RecipeDef, type StepDef,
} from '../data';
import { count } from './inventory';
import type { GameState, Job, Station, Worker } from './types';
import { statFor, workFactor, type StatId } from './workers';

/** The station a job works at right now, if any. */
export const jobStation = (s: GameState, job: Job) => (job.stationUid === null ? undefined : s.stations.find((x) => x.uid === job.stationUid));

export function xpForNext(level: number) {
  return 50 * level;
}

export function hasInputs(s: GameState, r: RecipeDef) {
  return Object.entries(r.inputs).every(([item, n]) => count(s, item as ItemId) >= (n ?? 0));
}

export function isMastered(s: GameState, w: Worker, r: RecipeDef) {
  if (r.level === 0) return true;
  return (s.mastery[r.id] ?? 0) >= MASTERY_CRAFTS || w.level >= r.level + MASTERY_SKILL_GAP;
}

/** Runtime copy of MINIGAMES so tests can switch the mini-games on. */
export const minigameSwitch = { on: MINIGAMES };

export function needsMinigame(s: GameState, w: Worker, job: Job) {
  const r = RECIPE_BY_ID[job.recipeId];
  if (!minigameSwitch.on || !w.isPlayer || r.level === 0) return false;
  return job.manual || !isMastered(s, w, r);
}

/** Seconds a step takes; with a smith, his stat for that kind of work speeds it up or slows it down. */
export function stepTime(s: GameState, r: RecipeDef, i: number, w?: Worker, st?: Station) {
  // past the last step (carrying the piece to the store): the last step's time
  const step = r.steps[Math.min(i, r.steps.length - 1)];
  const fast = (step.station === 'forge' || step.station === 'smelter' || step.station === 'bloomery') && s.upgrades.includes('bellows');
  // no water barrel: before cold work the smith waits for the piece to cool on air
  const prev = r.steps[Math.min(i, r.steps.length - 1) - 1];
  const wait = step.harden && prev?.cool && skipsStep(s, prev) ? AIR_COOL : 0;
  const lined = step.station === 'smelter' && st?.kind === 'smelter' && st.lvl === 2 ? LINING_SPEED : 1;
  return (fast ? step.time * 0.75 : step.time) * lined * workFactor(w, step.station) * moodFactor(w) + wait;
}

/** An optional step (cooling in the barrel) is passed over when the workshop has nowhere to do it. */
export function skipsStep(s: GameState, step: StepDef) {
  return !!step.optional && !s.stations.some((x) => x.kind === step.station);
}

export function canUnlock(s: GameState, r: RecipeDef) {
  if (s.unlocked.includes(r.id)) return false;
  if (r.requires && !s.upgrades.includes(r.requires)) return false;
  if (r.after && !s.unlocked.includes(r.after)) return false;
  return s.knowledge >= r.unlockCost;
}

/** Does the merchant sell this item to the smithy yet? Ore and the like only once it can smelt them. */
export function canBuy(s: GameState, item: ItemId) {
  const after = SHOP_AFTER[item];
  return SHOP[item] !== undefined && (!after || s.unlocked.includes(after));
}

/** Materials worth showing: on sale, or lying in the store. */
export function knownMaterial(s: GameState, item: ItemId) {
  return canBuy(s, item) || count(s, item) > 0;
}

/** Score 0..1 from the mini-game to a quality grade. */
export function scoreToQuality(score: number): Quality {
  if (score < 0.3) return 0;
  if (score < 0.55) return 1;
  if (score < 0.75) return 2;
  if (score < 0.92) return 3;
  return 4;
}

/** Seconds a smith spends on one piece at the stations that use this stat (forge and anvil, or the workbench); 0 when none do. */
export function statTime(s: GameState, w: Worker, r: RecipeDef, stat: StatId) {
  return r.steps.reduce((a, st, i) => (statFor(st.station) === stat && !skipsStep(s, st) ? a + stepTime(s, r, i, w) : a), 0);
}

/**
 * A stat's work by material, for the worker card: each material the known products are made of
 * (ingots for smithing, wood for carpentry), his average seconds per piece, and each product's time.
 * Smelting is left out: it makes the ingots rather than works them.
 */
export function materialTimes(s: GameState, w: Worker, stat: StatId) {
  const out: { item: ItemId; avg: number; list: { r: RecipeDef; t: number }[] }[] = [];
  for (const r of RECIPES) {
    if (r.output === null || r.level === 0 || !s.unlocked.includes(r.id)) continue;
    const t = statTime(s, w, r, stat);
    if (t <= 0) continue;
    const item = (Object.keys(r.inputs) as ItemId[]).find(
      (it) => MATERIALS.includes(it) && (stat === 'carpentry' ? it === 'wood' : it.endsWith('_ingot')),
    );
    if (!item) continue;
    let e = out.find((x) => x.item === item);
    if (!e) out.push((e = { item, avg: 0, list: [] }));
    e.list.push({ r, t });
  }
  for (const e of out) e.avg = e.list.reduce((a, x) => a + x.t, 0) / e.list.length;
  return out;
}
