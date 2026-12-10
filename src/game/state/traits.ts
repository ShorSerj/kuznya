// Traits: each hired smith has one or two, a strength or a weakness. They only scale numbers
// the rules already have (wage, walking, spoiling, cracking, experience, drafting), so a trait
// is one line in TRAITS and one multiplier where the rule reads it.

import type { Worker } from './types';

export type TraitId =
  | 'thrifty'
  | 'greedy'
  | 'swift'
  | 'slow'
  | 'steady'
  | 'careless'
  | 'quickLearner'
  | 'slowLearner'
  | 'draftsman';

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
};

export const TRAIT_IDS = Object.keys(TRAITS) as TraitId[];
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
