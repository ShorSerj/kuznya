// «Удовлетворённость»: a hired smith's mood, 0..MOOD_MAX. Each new day it moves toward what his
// pay deserves: a wage under the fair one (his stats, level and traits, as when he was hired)
// sours him, above it pleases him; a day the smithy ends in debt sours everyone. A content smith
// works faster, a sullen one slower, and at zero he asks for his pay and leaves. The player has no mood.

import { APPRENTICE_WAGE, ENGINEER_WAGE, HELPER_WAGE, LUMBERJACK_WAGE, MINER_WAGE } from '../data';
import { fireWorker } from './actions';
import { log } from './inventory';
import { wageTraitFactor, type TraitId } from './traits';
import { restMood } from './workday';
import type { GameState, Role, Worker, WorkerStats } from './types';
import { ROLE_STATS, roleOf, statOf } from './workers';

export const MOOD_MAX = 100;
export const MOOD_START = 70;
/** How far the mood may move in one day. */
export const MOOD_STEP = 15;
/** Each coin above or below the fair wage moves where his mood settles by this much. */
export const MOOD_PER_COIN = 8;
/** A day that ends with the smithy in debt (wages unpaid). */
export const MOOD_DEBT = 20;
export const WAGE_MIN = 1;
export const WAGE_MAX = 99;

export type MoodLevel = 'happy' | 'ok' | 'sad';

/** The wage his stats, level and traits are worth (hiring asks the same). */
export function fairWage(p: { stats: WorkerStats; level: number; traits: TraitId[]; role?: Role }) {
  const value = statValue(p) + (p.level - 1) * 2;
  const base = roleOf(p) === 'helper' ? HELPER_WAGE : roleOf(p) === 'engineer' ? ENGINEER_WAGE : roleOf(p) === 'lumberjack' ? LUMBERJACK_WAGE : roleOf(p) === 'miner' ? MINER_WAGE : APPRENTICE_WAGE;
  return Math.max(2, Math.round((base + value) * wageTraitFactor(p.traits)));
}

/** His stats against the baseline (2 each): the sum of what each is above or below it. */
export function statValue(p: { stats: WorkerStats; role?: Role }) {
  return ROLE_STATS[roleOf(p)].reduce((a, st) => a + statOf(p, st) - 2, 0);
}

/** Where his mood settles at his present wage; `rest` is what the seats and food add (workday.ts restMood). */
export function moodTarget(w: Worker, rest = 0) {
  return Math.max(0, Math.min(MOOD_MAX, 65 + (w.wage - fairWage(w)) * MOOD_PER_COIN + rest));
}

export function moodOf(w: Worker) {
  return w.isPlayer ? MOOD_MAX : (w.mood ?? MOOD_START);
}

export function moodLevel(mood: number): MoodLevel {
  return mood >= 70 ? 'happy' : mood >= 40 ? 'ok' : 'sad';
}

/** Work time multiplier: a content smith is quicker, a sullen one slower. */
export function moodFactor(w: Worker | undefined) {
  if (!w || w.isPlayer) return 1;
  const m = moodOf(w);
  return m >= 70 ? 0.9 : m < 40 ? 1.15 : 1;
}

/** Average mood of the hired smiths, or null when there are none (the «Работники» footer). */
export function teamMood(s: GameState) {
  const hired = s.workers.filter((w) => !w.isPlayer);
  return hired.length ? hired.reduce((a, w) => a + moodOf(w), 0) / hired.length : null;
}

/** A new day, after the wages are paid. */
export function dailyMood(s: GameState) {
  const debt = s.coins < 0;
  const rest = restMood(s);
  for (const w of s.workers.filter((x) => !x.isPlayer)) {
    const was = moodOf(w);
    const step = Math.max(-MOOD_STEP, Math.min(MOOD_STEP, moodTarget(w, rest) - was));
    w.mood = Math.max(0, Math.min(MOOD_MAX, was + step - (debt ? MOOD_DEBT : 0)));
    if (w.mood <= 0) {
      fireWorker(s, w.id);
      log(s, `${w.name} потребовал расчёт и ушёл: плата не по нему.`);
    } else if (w.mood < 40 && was >= 40) log(s, `${w.name} недоволен платой и работает спустя рукава.`);
  }
  if (debt && s.workers.some((w) => !w.isPlayer)) log(s, 'Кузня в долгу: работники недовольны.');
}

/** «−»/«+» beside his wage. */
export function setWage(s: GameState, id: number, wage: number) {
  const w = s.workers.find((x) => x.id === id);
  if (!w || w.isPlayer || !Number.isFinite(wage)) return false;
  w.wage = Math.max(WAGE_MIN, Math.min(WAGE_MAX, Math.round(wage)));
  return true;
}
