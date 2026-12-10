// Helpers («Помощники», learned in «Дерево мастерства»): they keep the smiths at their anvils and
// benches. Each helper does any mix of three chores, set in his info card:
// - «Переноска изделий» (items): a smith leaves a finished piece on the station he made it at
//   (Station.goods there, a «tray»), and a helper carries such pieces to a chest, up to his bag a trip;
// - «Пополнение сырья» (restock): when a smith takes a job, a free helper is called to bring its inputs
//   from the storages to the smith at his station (Job.porter), so the smith walks straight to work;
// - «Плавка слитков» (smelt): helpers take the smelting jobs from the shared queue; smiths then leave them.
// A helper earns experience for every unit he carries; his stats are walking speed and «Размер сумки»
// (units a trip). Ser's sample also has «Переноска слитков между хранилищами»: here every material's
// stock is pooled over its storages, so there is nothing to carry between them.

import { CHEST_CAP, MATERIALS, RECIPE_BY_ID, type ItemId, type RecipeDef } from '../data';
import { besideSpot, tileTaken, walkTo } from '../movement';
import { add, chestCount, chests, count, parseKey, putInChest, takeAny, trays } from './inventory';
import { gainXp, missingInputs, nearest, storesFor } from './jobs';
import { standSpot } from './layout';
import type { Chore, GameState, Job, Rng, Worker } from './types';
import { fillCandidates } from './hiring';
import { bagSize, isHelper } from './workers';

export const CHORES: Chore[] = ['items', 'restock', 'smelt'];

export const CHORE_NAMES: Record<Chore, string> = {
  items: 'Переноска изделий',
  restock: 'Пополнение сырья',
  smelt: 'Плавка слитков',
};

export const CHORE_TEXT: Record<Chore, string> = {
  items: 'Забирает готовые изделия у станков и относит в сундуки',
  restock: 'Приносит кузнецам материалы со складов прямо к станку',
  smelt: 'Выплавляет слитки в горне',
};

/** Experience for each unit carried. */
export const XP_PER_UNIT = 1;

export const doesChore = (w: Worker, c: Chore) => isHelper(w) && (w.chores ?? CHORES).includes(c);

/** Some helper here does this chore. */
export const anyHelperDoes = (s: GameState, c: Chore) => s.workers.some((w) => doesChore(w, c));

/** Smelting: a recipe that makes a material (an ingot) out of other materials. */
export const isSmelting = (r: RecipeDef) => r.output !== null && MATERIALS.includes(r.output) && Object.keys(r.inputs).length > 0;

const units = (load: Record<string, number> | undefined) => Object.values(load ?? {}).reduce((a, n) => a + n, 0);

/** Free for a new trip: no trip, no smelting, the day still on. */
function free(s: GameState, w: Worker) {
  return !s.dayOver && !w.task && w.jobId === null && w.state !== 'minigame';
}

/** Playtest (HELPERS_OPEN): «Помощники» learned for free, and helpers ask for work at once. */
export function openHelpers(s: GameState, rng: Rng = Math.random) {
  if (!s.upgrades.includes('helpers')) s.upgrades.push('helpers');
  fillCandidates(s, rng);
  return s;
}

/** Toggle one of a helper's chores (his info card). */
export function setChore(s: GameState, id: number, c: Chore, on: boolean) {
  const w = s.workers.find((x) => x.id === id);
  if (!w || !isHelper(w) || !CHORES.includes(c)) return false;
  const now = new Set(w.chores ?? CHORES);
  if (on) now.add(c);
  else now.delete(c);
  w.chores = CHORES.filter((x) => now.has(x));
  return true;
}

/** Only this chore (a card dragged to its column), or all of them («Все задачи»). */
export function setChores(s: GameState, id: number, list: Chore[]) {
  const w = s.workers.find((x) => x.id === id);
  if (!w || !isHelper(w)) return false;
  w.chores = CHORES.filter((c) => list.includes(c));
  return true;
}

/**
 * A smith took a job: the nearest free helper who restocks brings him its inputs.
 * Returns true when one comes (then the smith walks straight to his station).
 */
export function callPorter(s: GameState, smith: Worker, job: Job) {
  const r = RECIPE_BY_ID[job.recipeId];
  if (isHelper(smith) || job.porter != null || units(job.carried) > 0 || missingInputs(job, r).length === 0) return false;
  const list = s.workers.filter((h) => doesChore(h, 'restock') && free(s, h));
  if (!list.length) return false;
  const h = list.reduce((a, b) => (Math.hypot(b.x - smith.x, b.y - smith.y) < Math.hypot(a.x - smith.x, a.y - smith.y) ? b : a));
  job.porter = h.id;
  h.task = { kind: 'restock', jobId: job.id };
  h.load = {};
  h.seat = null;
  h.idleAt = null;
  return true;
}

/** Smiths leave finished pieces at the station when someone carries them to the chests. */
export const leavesAtStation = (s: GameState) => anyHelperDoes(s, 'items');

/** Back to the stores with whatever he holds; the trip is over (the job, if any, is the smith's again). */
export function dropTask(s: GameState, w: Worker) {
  for (const [k, n] of Object.entries(w.load ?? {})) add(s, k, n);
  w.load = {};
  if (w.task?.kind === 'restock') {
    const job = s.jobs.find((j) => j.id === (w.task as { jobId: number }).jobId);
    if (job && job.porter === w.id) job.porter = null;
  }
  w.task = null;
  w.state = 'idle';
}

/** Walk to p; when another worker stands there, to a tile beside it. True once there. */
function reach(s: GameState, w: Worker, p: { x: number; y: number }, dt: number) {
  if (tileTaken(s, w, p)) {
    if (Math.hypot(p.x - w.x, p.y - w.y) <= 1.6 && Number.isInteger(w.x) && Number.isInteger(w.y)) return true;
    const b = besideSpot(s, w, p);
    if (b) return walkTo(s, w, b, dt);
  }
  return walkTo(s, w, p, dt);
}

/**
 * One tick of a helper's trip, or start one. Returns true while he is busy with it;
 * false lets him smelt or rest (jobs.ts stepWorker).
 */
export function helperTrip(s: GameState, w: Worker, dt: number): boolean {
  if (!w.task && free(s, w) && doesChore(w, 'items')) {
    const st = nearest(w, trays(s));
    if (st) {
      w.task = { kind: 'items', uid: st.uid };
      w.seat = null;
      w.idleAt = null;
    }
  }
  if (!w.task) return false;
  return w.task.kind === 'restock' ? bring(s, w, w.task.jobId, dt) : clear(s, w, w.task.uid, dt);
}

/** What the job still needs beyond what the smith and the helper hold. */
function stillNeeded(job: Job, r: RecipeDef, load: Record<string, number>) {
  const held: Partial<Record<ItemId, number>> = {};
  for (const [k, n] of Object.entries(load)) held[parseKey(k).item] = (held[parseKey(k).item] ?? 0) + n;
  return missingInputs(job, r)
    .map(([it, n]) => [it, n - (held[it] ?? 0)] as const)
    .filter(([, n]) => n > 0);
}

/** «Пополнение сырья»: storages -> the smith at his station, a bagful a trip. */
function bring(s: GameState, w: Worker, jobId: number, dt: number) {
  const job = s.jobs.find((j) => j.id === jobId);
  const smith = job && s.workers.find((x) => x.id === job.workerId);
  if (!job || !smith || job.porter !== w.id || job.phase !== 'fetch') {
    dropTask(s, w);
    return false;
  }
  w.load ??= {};
  const r = RECIPE_BY_ID[job.recipeId];
  const need = stillNeeded(job, r, w.load);
  const room = bagSize(w) - units(w.load);
  if (need.length && room > 0) {
    const st = nearest(w, storesFor(s, need[0][0]));
    if (!st) {
      dropTask(s, w);
      return false;
    }
    if (!reach(s, w, standSpot(st), dt)) {
      w.state = 'walking';
      return true;
    }
    // someone took the materials meanwhile: the smith will find out himself
    if (need.some(([it, n]) => count(s, it) < n)) {
      dropTask(s, w);
      return false;
    }
    let left = room;
    for (const [it, n] of need) {
      if (left <= 0 || !storesFor(s, it).includes(st)) continue;
      for (const [k, t] of Object.entries(takeAny(s, it, Math.min(n, left)))) {
        w.load[k] = (w.load[k] ?? 0) + t;
        left -= t;
      }
    }
    w.state = 'walking';
    return true;
  }
  // a full bag, or everything the job needs: to the smith
  if (!reach(s, w, { x: smith.x, y: smith.y }, dt)) {
    w.state = 'walking';
    return true;
  }
  const n = units(w.load);
  for (const [k, t] of Object.entries(w.load)) job.carried[k] = (job.carried[k] ?? 0) + t;
  w.load = {};
  gainXp(s, w, n * XP_PER_UNIT);
  if (missingInputs(job, r).length === 0) {
    job.porter = null;
    w.task = null;
  }
  w.state = 'idle';
  return true;
}

/** «Переноска изделий»: pieces left at a station -> the nearest chest with room. */
function clear(s: GameState, w: Worker, uid: number, dt: number) {
  w.load ??= {};
  const st = s.stations.find((x) => x.uid === uid);
  if (units(w.load) === 0) {
    if (!st || chestCount(st) === 0 || s.dayOver) {
      w.task = null;
      return false;
    }
    if (!reach(s, w, standSpot(st), dt)) {
      w.state = 'walking';
      return true;
    }
    let left = bagSize(w);
    for (const [k, n] of Object.entries(st.goods ?? {})) {
      const t = Math.min(n, left);
      if (t <= 0) break;
      putInChest(st, k, -t);
      w.load[k] = (w.load[k] ?? 0) + t;
      left -= t;
    }
    w.state = 'walking';
    return true;
  }
  const n = units(w.load);
  const box = chests(s);
  const chest = nearest(w, box.filter((c) => chestCount(c) + n <= CHEST_CAP)) ?? nearest(w, box);
  if (!chest) {
    // no chest at all (cannot happen in play): the pieces go wherever add() puts them
    dropTask(s, w);
    return false;
  }
  if (!reach(s, w, standSpot(chest), dt)) {
    w.state = 'walking';
    return true;
  }
  for (const [k, t] of Object.entries(w.load)) putInChest(chest, k, t);
  w.load = {};
  gainXp(s, w, n * XP_PER_UNIT);
  w.task = null;
  w.state = 'idle';
  return true;
}

/** What his bag holds, by item, for the scene and the activity line. */
export function loadOf(w: Worker): { item: ItemId; n: number }[] {
  const out: { item: ItemId; n: number }[] = [];
  for (const [k, n] of Object.entries(w.load ?? {})) {
    const it = parseKey(k).item;
    const e = out.find((x) => x.item === it);
    if (e) e.n += n;
    else out.push({ item: it, n });
  }
  return out;
}

/** The activity line of a helper on a trip, or null. */
export function tripActivity(s: GameState, w: Worker, list: string): string | null {
  const t = w.task;
  if (!t) return null;
  if (t.kind === 'restock') {
    const job = s.jobs.find((j) => j.id === t.jobId);
    const smith = job && s.workers.find((x) => x.id === job.workerId);
    const to = smith ? ` для ${smith.isPlayer ? 'вас' : smith.name}` : '';
    return units(w.load) ? `несёт ${list}${to}` : `идёт на склад за материалами${to}`;
  }
  return units(w.load) ? `несёт в сундук: ${list}` : 'идёт за готовыми изделиями к станку';
}
