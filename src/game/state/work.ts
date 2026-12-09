// What shared work a smith takes and in what order: the columns of the «Работники» window and
// «Порядок создания». Jobs in his own queue he always takes; a job he holds already he finishes.

import { ITEMS, RECIPE_BY_ID } from '../data';
import type { GameState, Job, PickOrder, WorkMode, Worker } from './types';

export const WORK_MODES: WorkMode[] = ['all', 'orders', 'stock'];
export const PICK_ORDERS: PickOrder[] = ['none', 'urgent', 'pricey'];

export const WORK_TEXT: Record<WorkMode, string> = {
  all: 'Берёт любые задачи: по заказам торговцев и на продажу',
  orders: 'Изготавливает предметы только для торговцев',
  stock: 'Изготавливает предметы только на продажу',
};

export const PICK_TEXT: Record<PickOrder, string> = {
  none: 'Нет предпочтений',
  urgent: 'Сначала срочные заказы',
  pricey: 'Сначала дорогие изделия',
};

/** The taken order a job serves, if any (old saves tagged only the final piece). */
export function jobOrder(j: Job) {
  return j.forOrder ?? j.orderId ?? null;
}

/** May this smith take this job from the shared queue? */
export function takesJob(w: Worker, j: Job) {
  const mode = w.work ?? 'all';
  if (mode === 'all') return true;
  return (jobOrder(j) !== null) === (mode === 'orders');
}

/** The shared jobs in the order he would pick them: his preference first, then queue order. */
export function byPreference(s: GameState, w: Worker, jobs: Job[]) {
  const pick = w.pick ?? 'none';
  if (pick === 'none') return jobs;
  const score = (j: Job) => {
    if (pick === 'urgent') {
      const id = jobOrder(j);
      return id !== null && s.orders.some((o) => o.id === id && o.urgent) ? 1 : 0;
    }
    const r = RECIPE_BY_ID[j.recipeId];
    return r.output === null ? 0 : ITEMS[r.output].price * r.qty;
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
