// What a smith is good at: three stats (walking, smithing, carpentry) and his daily wage.
// Stat 2 is the baseline the step times in data.ts are written for; each point
// above or below makes him a little faster or slower at that kind of work.

import { APPRENTICE_WAGE, COOP_PER_POINT, RECIPE_BY_ID, STAT_BASE, type StationId } from '../data';
import { draftFactor, walkTraitFactor } from './traits';
import type { Role, Worker, WorkerStats } from './types';

export type StatId = keyof WorkerStats;

/** Smiths hired by the old «Нанять подмастерье» upgrade, in order; old saves look their stats up here. */
export const HIRES: { name: string; stats: WorkerStats; wage: number }[] = [
  { name: 'Тимофей', stats: { speed: 2, smithing: 2, carpentry: 1 }, wage: APPRENTICE_WAGE },
  { name: 'Ярополк', stats: { speed: 3, smithing: 2, carpentry: 2 }, wage: APPRENTICE_WAGE + 1 },
  { name: 'Прохор', stats: { speed: 2, smithing: 3, carpentry: 1 }, wage: APPRENTICE_WAGE + 1 },
];

export const PLAYER_STATS: WorkerStats = { speed: 2, smithing: 2, carpentry: 2 };
/** A helper has no trade at the forge or the bench: walking and his bag. */
export const HELPER_STATS: WorkerStats = { speed: 2, smithing: 0, carpentry: 0, bag: 2 };

/** An engineer neither forges nor carries: walking, research and cooperation. */
export const ENGINEER_STATS: WorkerStats = { speed: 2, smithing: 0, carpentry: 0, research: 2, coop: 2 };

/** A woodcutter walks, chops, saws and holds out. */
export const LUMBER_STATS: WorkerStats = { speed: 2, smithing: 0, carpentry: 0, chop: 2, saw: 2, stamina: 2 };

/** A miner walks, digs, crushes and holds out. */
export const MINER_STATS: WorkerStats = { speed: 2, smithing: 0, carpentry: 0, dig: 2, crush: 2, stamina: 2 };

/** The stats each role has, in the order the cards show them. */
export const ROLE_STATS: Record<Role, StatId[]> = {
  smith: ['speed', 'smithing', 'carpentry'],
  helper: ['speed', 'bag'],
  engineer: ['speed', 'research', 'coop'],
  lumberjack: ['speed', 'chop', 'saw', 'stamina'],
  miner: ['speed', 'dig', 'crush', 'stamina'],
};

export const roleOf = (w: { role?: Role }): Role => w.role ?? 'smith';
export const isHelper = (w: { role?: Role }) => w.role === 'helper';
export const isEngineer = (w: { role?: Role }) => w.role === 'engineer';
export const isLumberjack = (w: { role?: Role }) => w.role === 'lumberjack';
export const isMiner = (w: { role?: Role }) => w.role === 'miner';
export const isSmith = (w: { role?: Role }) => roleOf(w) === 'smith';
export const smiths = (list: Worker[]) => list.filter(isSmith);
export const helpers = (list: Worker[]) => list.filter(isHelper);
export const engineers = (list: Worker[]) => list.filter(isEngineer);
export const lumberjacks = (list: Worker[]) => list.filter(isLumberjack);
export const miners = (list: Worker[]) => list.filter(isMiner);
/** The people of the forge: everyone but the woodcutters and miners, who live in the forest and the mine. */
export const forgeCrew = (list: Worker[]) => list.filter((w) => !isLumberjack(w) && !isMiner(w));

/** Units a helper carries in one trip: one per point of «Размер сумки». */
export function bagSize(w: Worker) {
  return Math.max(1, statOf(w, 'bag'));
}

/** Walking speed multiplier: ±10% per point from the baseline, times his trait (swift or slow). */
export function walkFactor(w: Worker) {
  return (1 + (statOf(w, 'speed') - STAT_BASE) * 0.1) * walkTraitFactor(w);
}

/** Which stat a station's work uses; null when none does (drafting, the water barrel). */
export function statFor(station: StationId): StatId | null {
  if (station === 'forge' || station === 'smelter' || station === 'bloomery' || station === 'anvil' || station === 'grindstone') return 'smithing';
  if (station === 'workbench') return 'carpentry';
  return null;
}

/** Work time multiplier at a station: −8% per point above the baseline, +8% per point below. */
export function workFactor(w: Worker | undefined, station: StationId) {
  // a helper only smelts, at the baseline pace
  if (w && isHelper(w)) return 1;
  // research: −8% drawing time per point, like a smith's trade
  if (w && isEngineer(w) && station === 'drafting') return (1 - (statOf(w, 'research') - STAT_BASE) * 0.08) * draftFactor(w);
  if (w && station === 'drafting') return draftFactor(w);
  const st = statFor(station);
  if (!w || !st) return 1;
  return 1 - (statOf(w, st) - STAT_BASE) * 0.08;
}

export function statOf(w: { stats?: WorkerStats }, st: StatId) {
  return w.stats?.[st] ?? STAT_BASE;
}

/** Coins a day the smithy pays all its smiths (the player works for free). */
export function totalWage(workers: Worker[]) {
  return workers.reduce((a, w) => a + (w.isPlayer ? 0 : w.wage), 0);
}

/** Share added to an engineer's ideas by working beside other engineers; 0 when he is alone. */
export function coopBonus(list: Worker[], w: Worker) {
  const others = engineers(list).filter((x) => x.id !== w.id).length;
  return others > 0 ? statOf(w, 'coop') * COOP_PER_POINT : 0;
}

/** Ideas an engineer makes in a working day of `seconds`, cooperation included (the info card shows it). */
export function ideasPerDay(list: Worker[], w: Worker, seconds: number) {
  const r = RECIPE_BY_ID.blueprint;
  const t = r.steps[0].time * workFactor(w, 'drafting');
  return Math.floor((seconds / t) * (r.ideas ?? 0) * (1 + coopBonus(list, w)));
}
