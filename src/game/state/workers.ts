// What a smith is good at: three stats (walking, smithing, carpentry) and his daily wage.
// Stat 2 is the baseline the step times in data.ts are written for; each point
// above or below makes him a little faster or slower at that kind of work.

import { APPRENTICE_WAGE, STAT_BASE, type StationId } from '../data';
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

/** The stats each role has, in the order the cards show them. */
export const ROLE_STATS: Record<Role, StatId[]> = {
  smith: ['speed', 'smithing', 'carpentry'],
  helper: ['speed', 'bag'],
};

export const roleOf = (w: { role?: Role }): Role => w.role ?? 'smith';
export const isHelper = (w: { role?: Role }) => w.role === 'helper';
export const smiths = (list: Worker[]) => list.filter((w) => !isHelper(w));
export const helpers = (list: Worker[]) => list.filter(isHelper);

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
  if (station === 'forge' || station === 'smelter' || station === 'anvil') return 'smithing';
  if (station === 'workbench') return 'carpentry';
  return null;
}

/** Work time multiplier at a station: −8% per point above the baseline, +8% per point below. */
export function workFactor(w: Worker | undefined, station: StationId) {
  // a helper only smelts, at the baseline pace
  if (w && isHelper(w)) return 1;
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
