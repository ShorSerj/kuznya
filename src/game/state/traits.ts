// Traits: everyone but the player has exactly two: a strength and a weakness, rarely two strengths. They only scale numbers
// the rules already have (wage, walking, spoiling, cracking, experience, drafting), so a trait
// is one line in TRAITS and one multiplier where the rule reads it.

import type { Rng, Role, Worker } from './types';

export type TraitId =
  | 'thrifty'
  | 'greedy'
  | 'swift'
  | 'slow'
  | 'steady'
  | 'careless'
  | 'quickLearner'
  | 'slowLearner'
  | 'draftsman'
  | 'axeman'
  | 'pickman'
  | 'frail';

export interface TraitDef {
  id: TraitId;
  /** Player-facing line, as on the worker card. */
  text: string;
  good: boolean;
  /** Traits that cannot come together with this one (its opposite). */
  not?: TraitId;
}

export const TRAITS: Record<TraitId, TraitDef> = {
  thrifty: { id: 'thrifty', text: 'Требует на 10% меньшую плату', good: true, not: 'greedy' },
  greedy: { id: 'greedy', text: 'Требует на 20% большую плату', good: false, not: 'thrifty' },
  swift: { id: 'swift', text: 'Ходит на 20% быстрее', good: true, not: 'slow' },
  slow: { id: 'slow', text: 'Ходит на 20% медленнее', good: false, not: 'swift' },
  steady: { id: 'steady', text: 'Вдвое реже портит сложные изделия', good: true },
  careless: { id: 'careless', text: 'Ножи и топоры у него вдвое чаще выходят на сорт хуже', good: false },
  quickLearner: { id: 'quickLearner', text: 'Набирает опыт на 25% быстрее', good: true, not: 'slowLearner' },
  slowLearner: { id: 'slowLearner', text: 'Набирает опыт на 25% медленнее', good: false, not: 'quickLearner' },
  draftsman: { id: 'draftsman', text: 'Чертит на 25% быстрее', good: true },
  axeman: { id: 'axeman', text: 'Рубит древесину, делая на 2 удара меньше', good: true },
  pickman: { id: 'pickman', text: 'Бьёт кайлой метко: на 2 удара меньше на жилу', good: true },
  frail: { id: 'frail', text: 'Выносливость ниже на 10', good: false },
};

/** The woodcutters' own traits: they mean nothing at the forge. */
export const LUMBER_ONLY: TraitId[] = ['axeman', 'frail'];
/** A miner's own: the frail one is shared with the woodcutters. */
export const MINER_ONLY: TraitId[] = ['pickman', 'frail'];
export const TRAIT_IDS = (Object.keys(TRAITS) as TraitId[]).filter((t) => !LUMBER_ONLY.includes(t) && !MINER_ONLY.includes(t));
/** Traits that mean something for a helper: he neither forges nor draws. */
export const HELPER_TRAITS: TraitId[] = ['thrifty', 'greedy', 'swift', 'slow', 'quickLearner', 'slowLearner'];

/** An engineer draws and walks: no forging traits. */
export const ENGINEER_TRAITS: TraitId[] = ['thrifty', 'greedy', 'swift', 'slow', 'quickLearner', 'slowLearner', 'draftsman'];

const has = (w: Worker, t: TraitId) => !!w.traits?.includes(t);

/** Wage multiplier from traits, applied when a candidate is rolled. */
export function wageTraitFactor(traits: TraitId[]) {
  return (traits.includes('thrifty') ? 0.9 : 1) * (traits.includes('greedy') ? 1.2 : 1);
}

export function walkTraitFactor(w: Worker) {
  return has(w, 'swift') ? 1.2 : has(w, 'slow') ? 0.8 : 1;
}

/** Chance a hired smith spoils a recipe above his level. */
export function spoilChance(w: Worker) {
  return has(w, 'steady') ? 0.15 : 0.3;
}

export function crackFactor(w: Worker) {
  return has(w, 'careless') ? 2 : 1;
}

export function xpFactor(w: Worker) {
  return has(w, 'quickLearner') ? 1.25 : has(w, 'slowLearner') ? 0.75 : 1;
}

/** Drafting time multiplier. */
export function draftFactor(w: Worker) {
  return has(w, 'draftsman') ? 0.75 : 1;
}

/** Axe blows fewer (a trait). */
export const hitsBonus = (w: Worker) => (has(w, 'axeman') || has(w, 'pickman') ? 2 : 0);
/** Stamina points fewer or more (a trait). */
export const staminaBonus = (w: Worker) => (has(w, 'frail') ? -10 : 0);

/** Share of people born with two strengths and no weakness. */
export const DOUBLE_STRENGTH_CHANCE = 0.1;

export function traitPool(role: Role = 'smith'): TraitId[] {
  if (role === 'miner') return [...HELPER_TRAITS, ...MINER_ONLY];
  return role === 'lumberjack' ? [...HELPER_TRAITS, ...LUMBER_ONLY] : role === 'helper' ? HELPER_TRAITS : role === 'engineer' ? ENGINEER_TRAITS : TRAIT_IDS;
}

/** Two traits (never a trait and its opposite): usually a strength and a weakness, rarely two strengths.
 *  `have` are traits he keeps (an old save's single trait): only the missing ones are rolled. */
export function rollTraits(role: Role, rng: Rng, have: TraitId[] = []): TraitId[] {
  const pool = traitPool(role);
  const out = have.slice(0, 2);
  const pick = (good: boolean) => {
    const free = pool.filter((t) => TRAITS[t].good === good && !out.includes(t) && !out.some((x) => TRAITS[x].not === t));
    if (free.length) out.push(free[Math.floor(rng() * free.length)]);
  };
  if (out.length === 0) {
    pick(true);
    pick(rng() >= DOUBLE_STRENGTH_CHANCE ? false : true);
  } else if (out.length === 1) {
    // complete the pair: opposite kind to what he has, with the same rare chance of a second strength
    const double = rng() < DOUBLE_STRENGTH_CHANCE;
    pick(double ? TRAITS[out[0]].good : !TRAITS[out[0]].good);
  }
  // a pool too small for the kind asked: fill with anything free
  while (out.length < 2) {
    const free = pool.filter((t) => !out.includes(t) && !out.some((x) => TRAITS[x].not === t));
    if (!free.length) break;
    out.push(free[Math.floor(rng() * free.length)]);
  }
  return out;
}
