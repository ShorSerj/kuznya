// What a smith is good at: three stats (walking, smithing, carpentry) and his daily wage.
// Stat 2 is the baseline the step times in data.ts are written for; each point
// above or below makes him a little faster or slower at that kind of work.

import { APPRENTICE_WAGE, STAT_BASE, type StationId } from '../data';
import type { Worker, WorkerStats } from './types';

export type StatId = keyof WorkerStats;

/** Hired smiths in the order they come; stats and wage are theirs (candidates to choose from come later). */
export const HIRES: { name: string; stats: WorkerStats; wage: number }[] = [
  { name: 'Тимофей', stats: { speed: 2, smithing: 2, carpentry: 1 }, wage: APPRENTICE_WAGE },
  { name: 'Ярополк', stats: { speed: 3, smithing: 2, carpentry: 2 }, wage: APPRENTICE_WAGE + 1 },
  { name: 'Прохор', stats: { speed: 2, smithing: 3, carpentry: 1 }, wage: APPRENTICE_WAGE + 1 },
];

export const PLAYER_STATS: WorkerStats = { speed: 2, smithing: 2, carpentry: 2 };

/** Walking speed multiplier: ±10% per point from the baseline. */
export function walkFactor(w: Worker) {
  return 1 + (statOf(w, 'speed') - STAT_BASE) * 0.1;
}

/** Which stat a station's work uses; null when none does (drafting, the water barrel). */
export function statFor(station: StationId): StatId | null {
  if (station === 'forge' || station === 'anvil') return 'smithing';
  if (station === 'workbench') return 'carpentry';
  return null;
}

/** Work time multiplier at a station: −8% per point above the baseline, +8% per point below. */
export function workFactor(w: Worker | undefined, station: StationId) {
  const st = statFor(station);
  if (!w || !st) return 1;
  return 1 - (statOf(w, st) - STAT_BASE) * 0.08;
}

export function statOf(w: Worker, st: StatId) {
  return w.stats?.[st] ?? STAT_BASE;
}

/** Coins a day the smithy pays all its smiths (the player works for free). */
export function totalWage(workers: Worker[]) {
  return workers.reduce((a, w) => a + (w.isPlayer ? 0 : w.wage), 0);
}
