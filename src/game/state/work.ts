// What shared work a smith takes and in what order: the columns of the «Работники» window and
// «Порядок создания». Jobs in his own queue he always takes; a job he holds already he finishes.

import { ITEMS, RECIPE_BY_ID, type ItemId, type RecipeDef } from '../data';
import type { GameState, Job, PickOrder, WorkMode, Worker } from './types';

export const WORK_MODES: WorkMode[] = ['all', 'orders', 'stock', 'research'];
export const PICK_ORDERS: PickOrder[] = ['none', 'pricey', 'cheap', 'hard', 'easy', 'metal', 'wood'];

export const WORK_TEXT: Record<WorkMode, string> = {
  all: 'Берёт любые задачи: для торговцев, для стоек, чертежи',
  orders: 'Изготавливает предметы только для торговцев',
  stock: 'Изготавливает предметы только для стоек',
  research: 'Занимается только разработкой: чертит чертежи',
};

export const PICK_TEXT: Record<PickOrder, string> = {
  none: 'Нет предпочтений',
  pricey: 'Сначала самые дорогие',
  cheap: 'Сначала самые дешёвые',
  hard: 'Сначала самые сложные',
  easy: 'Сначала самые простые',
  metal: 'Металлические предметы',
  wood: 'Деревянные предметы',
};

const METALS: ItemId[] = ['copper_ore', 'iron_ore', 'tin', 'coal', 'copper_ingot', 'bronze_ingot', 'iron_bloom', 'iron_bar'];

/** How hard a recipe is: its level, then its working time. */
function difficulty(r: RecipeDef) {
  return r.level * 1000 + r.steps.reduce((a, st) => a + st.time, 0);
}

/** The taken order a job serves, if any (old saves tagged only the final piece). */
export function jobOrder(j: Job) {
  return j.forOrder ?? j.orderId ?? null;
}

/** May this smith take this job from the shared queue? */
export function takesJob(w: Worker, j: Job) {
  const mode = w.work ?? 'all';
  if (mode === 'all') return true;
  // a blueprint makes no item: it is development work, not making for sale
  if (RECIPE_BY_ID[j.recipeId].output === null) return mode === 'research';
  if (mode === 'research') return false;
  return (jobOrder(j) !== null) === (mode === 'orders');
}

/** The shared jobs in the order he would pick them: his preference first, then queue order. */
export function byPreference(_s: GameState, w: Worker, jobs: Job[]) {
  const pick = w.pick ?? 'none';
  if (pick === 'none') return jobs;
  const score = (j: Job) => {
    const r = RECIPE_BY_ID[j.recipeId];
    const inputs = Object.keys(r.inputs) as ItemId[];
    const price = r.output === null ? 0 : ITEMS[r.output].price * r.qty;
    switch (pick) {
      case 'pricey': return price;
      // work that makes no item (a blueprint) never counts as cheap or easy
      case 'cheap': return r.output === null ? -Infinity : -price;
      case 'hard': return difficulty(r);
      case 'easy': return r.output === null ? -Infinity : -difficulty(r);
      case 'metal': return inputs.some((it) => METALS.includes(it)) ? 1 : 0;
      case 'wood': return inputs.includes('wood') ? 1 : 0;
    }
  };
  // a stable sort keeps the queue order among equals
  return jobs.map((j, i) => ({ j, i, k: score(j) })).sort((a, b) => b.k - a.k || a.i - b.i).map((x) => x.j);
}

export function setWorkMode(s: GameState, id: number, mode: WorkMode) {
  const w = s.workers.find((x) => x.id === id);
  if (!w || !WORK_MODES.includes(mode)) return false;
  w.work = mode;
  return true;
}

export function setPickOrder(s: GameState, id: number, pick: PickOrder) {
  const w = s.workers.find((x) => x.id === id);
  if (!w || !PICK_ORDERS.includes(pick)) return false;
  w.pick = pick;
  return true;
}
