// Player actions called from the UI through act(): trade, queues,
// unlocking, upgrades, orders, the end of the mini-game.

import {
  ITEMS, MAX_TAKEN_ORDERS, QUALITY_PRICE, RECIPE_BY_ID, SHOP, UPGRADES, URGENT_TTL, type ItemId, type RecipeDef, type UpgradeId,
} from '../data';
import { emit } from '../events';
import { freeTile } from '../movement';
import { add, count, log, parseKey } from './inventory';
import { advanceStep, missingInputs } from './jobs';
import { storageCap } from './layout';
import { makeWorker } from './newgame';
import { canUnlock, scoreToQuality } from './rules';
import type { GameState } from './types';

export function buy(s: GameState, item: ItemId, n: number) {
  const price = SHOP[item];
  if (price === undefined || s.coins < price * n) return false;
  if (count(s, item) + n > storageCap(s, item)) return false;
  s.coins -= price * n;
  add(s, item, n);
  return true;
}

export function sell(s: GameState, key: string, n = 1) {
  if ((s.inv[key] ?? 0) < n) return false;
  const { item, quality } = parseKey(key);
  const mult = quality === undefined ? 1 : QUALITY_PRICE[quality];
  const gain = Math.max(1, Math.round(ITEMS[item].price * mult)) * n;
  add(s, key, -n);
  s.coins += gain;
  emit({ type: 'coins', amount: gain });
  return true;
}

/** Units of an item that queued and running jobs will still put in the store. */
export function pendingOutput(s: GameState, item: ItemId) {
  return s.jobs.reduce((a, j) => {
    const r = RECIPE_BY_ID[j.recipeId];
    return r.output === item ? a + r.qty : a;
  }, 0);
}

/** Is there storage room for this recipe's output, counting jobs already queued? */
export function hasRoom(s: GameState, r: RecipeDef) {
  return count(s, r.output) + pendingOutput(s, r.output) + r.qty <= storageCap(s, r.output);
}

/**
 * Units of an item still free for new work: what is in the store, plus what
 * queued jobs will make, minus what queued jobs have yet to pick up.
 * Counting future output lets the player plan a chain (ingots, then nails).
 */
export function freeStock(s: GameState, item: ItemId) {
  const reserved = s.jobs.reduce((a, j) => {
    const left = missingInputs(j, RECIPE_BY_ID[j.recipeId]).find(([it]) => it === item);
    return a + (left ? left[1] : 0);
  }, 0);
  return count(s, item) + pendingOutput(s, item) - reserved;
}

/** Are there materials for one more of this recipe, after what the queue already needs? */
export function hasMaterials(s: GameState, r: RecipeDef) {
  return (Object.entries(r.inputs) as [ItemId, number][]).every(([item, n]) => freeStock(s, item) >= n);
}

/**
 * Queue a craft for a smith (or for anyone when assignee is null).
 * Nothing leaves the store here: the smith carries the inputs off himself
 * when he takes the job. Only as many jobs as the materials cover can be queued.
 * Manual jobs go to the player.
 */
export function enqueue(s: GameState, recipeId: string, manual = false, assignee: number | null = null) {
  const r = RECIPE_BY_ID[recipeId];
  if (!r || !s.unlocked.includes(recipeId) || !hasRoom(s, r) || !hasMaterials(s, r)) return false;
  if (assignee !== null && !s.workers.some((w) => w.id === assignee)) return false;
  if (manual) assignee = s.workers.find((w) => w.isPlayer)!.id;
  s.jobs.push({
    id: s.nextId++,
    recipeId,
    manual,
    assignee,
    workerId: null,
    stepIndex: 0,
    progress: 0,
    quality: null,
    spoiled: false,
    stationUid: null,
    phase: 'fetch',
    carried: {},
  });
  return true;
}

/** Cancel a job not yet started. Nothing was taken from the store for it yet. */
export function cancelJob(s: GameState, jobId: number) {
  const job = s.jobs.find((j) => j.id === jobId);
  if (!job || job.workerId !== null) return false;
  s.jobs = s.jobs.filter((j) => j !== job);
  return true;
}

/** Jobs waiting in a smith's personal queue (not started), in order. */
export function queueOf(s: GameState, assignee: number | null) {
  return s.jobs.filter((j) => j.workerId === null && j.assignee === assignee);
}

/** Move a waiting job one place up (-1) or down (+1) within its queue. */
export function moveJob(s: GameState, jobId: number, dir: -1 | 1) {
  const job = s.jobs.find((j) => j.id === jobId);
  if (!job || job.workerId !== null) return false;
  const q = queueOf(s, job.assignee);
  const other = q[q.indexOf(job) + dir];
  if (!other) return false;
  const a = s.jobs.indexOf(job);
  const b = s.jobs.indexOf(other);
  [s.jobs[a], s.jobs[b]] = [s.jobs[b], s.jobs[a]];
  return true;
}

/** Hand a waiting job to another smith's queue (null = anyone). */
export function reassignJob(s: GameState, jobId: number, assignee: number | null) {
  const job = s.jobs.find((j) => j.id === jobId);
  if (!job || job.workerId !== null) return false;
  const w = assignee === null ? undefined : s.workers.find((x) => x.id === assignee);
  if (assignee !== null && !w) return false;
  if (job.manual && !w?.isPlayer) return false;
  job.assignee = assignee;
  // move to the end of the new queue
  s.jobs = s.jobs.filter((j) => j !== job);
  s.jobs.push(job);
  return true;
}

export function unlock(s: GameState, recipeId: string) {
  const r = RECIPE_BY_ID[recipeId];
  if (!r || !canUnlock(s, r)) return false;
  s.knowledge -= r.unlockCost;
  s.unlocked.push(r.id);
  log(s, `Открыт чертёж: ${r.name}.`);
  emit({ type: 'unlock' });
  return true;
}

export function buyUpgrade(s: GameState, id: UpgradeId) {
  const u = UPGRADES.find((x) => x.id === id)!;
  const repeatable = id === 'apprentice';
  if (s.coins < u.cost || (!repeatable && s.upgrades.includes(id))) return false;
  if (id === 'apprentice' && s.workers.length >= 3) return false;
  s.coins -= u.cost;
  if (id === 'apprentice') {
    const names = ['Тимофей', 'Ярослава', 'Прохор'];
    const name = names[(s.workers.length - 1) % names.length];
    const nw = makeWorker(s.nextId++, name, false, s.stations);
    Object.assign(nw, freeTile(s, nw));
    s.workers.push(nw);
    log(s, `${name} теперь работает в кузне.`);
  } else {
    s.upgrades.push(id);
    log(s, `Куплено: ${u.name}.`);
  }
  return true;
}

/** Takes an offered order: urgent ones start their deadline now. */
export function acceptOrder(s: GameState, orderId: number) {
  const o = s.orders.find((x) => x.id === orderId);
  if (!o || o.accepted) return false;
  if (s.orders.filter((x) => x.accepted).length >= MAX_TAKEN_ORDERS) return false;
  o.accepted = true;
  o.expiresAt = o.urgent ? s.time + URGENT_TTL : null;
  log(s, `Заказ принят: ${ITEMS[o.item].name} × ${o.qty}.`);
  return true;
}

/** Turns down an offer, or gives up a taken order (no penalty: the customer just leaves). */
export function declineOrder(s: GameState, orderId: number) {
  const o = s.orders.find((x) => x.id === orderId);
  if (!o) return false;
  s.orders = s.orders.filter((x) => x !== o);
  log(s, o.accepted ? `Отказались от заказа: ${ITEMS[o.item].name}.` : `Заказ отклонён: ${ITEMS[o.item].name}.`);
  return true;
}

export function fulfill(s: GameState, orderId: number) {
  const o = s.orders.find((x) => x.id === orderId);
  if (!o || !o.accepted) return false;
  const keys = Object.keys(s.inv)
    .filter((k) => {
      const p = parseKey(k);
      return p.item === o.item && (p.quality ?? 1) >= o.minQuality;
    })
    .sort((a, b) => (parseKey(a).quality ?? 0) - (parseKey(b).quality ?? 0));
  const have = keys.reduce((a, k) => a + s.inv[k], 0);
  if (have < o.qty) return false;
  let need = o.qty;
  for (const k of keys) {
    const t = Math.min(need, s.inv[k]);
    add(s, k, -t);
    need -= t;
    if (need === 0) break;
  }
  s.coins += o.reward;
  s.knowledge += 1;
  s.orders = s.orders.filter((x) => x !== o);
  log(s, `Заказ выполнен: +${o.reward} монет, +1 знание.`);
  emit({ type: 'coins', amount: o.reward });
  return true;
}

/** Called by the UI when the forging mini-game ends. score is 0..1. */
export function finishMinigame(s: GameState, workerId: number, score: number) {
  const w = s.workers.find((x) => x.id === workerId);
  const job = w && s.jobs.find((j) => j.id === w.jobId);
  if (!w || !job || w.state !== 'minigame') return;
  job.quality = scoreToQuality(score);
  advanceStep(s, w, job);
}
