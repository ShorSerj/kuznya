// Player actions called from the UI through act(): trade, queues,
// unlocking, upgrades, the end of the mini-game (orders are in orders.ts).

import {
  BP_POINTS_PER_SKILL, MAX_WORKERS, QUALITY_PRICE, RECIPE_BY_ID, SHOP, UPGRADES, type ItemId, type RecipeDef, type UpgradeId,
} from '../data';
import { emit } from '../events';
import { freeTile } from '../movement';
import { add, chestCount, count, invKey, isGood, log, parseKey, putInChest, stock } from './inventory';
import { blueprintPrice } from './blueprints';
import { advanceStep, missingInputs } from './jobs';
import { storageCap } from './layout';
import { makeWorker } from './newgame';
import { canBuy, canUnlock, scoreToQuality } from './rules';
import type { GameState } from './types';
import { rollTraits } from './traits';
import { HIRES, smiths } from './workers';
import { dropTask } from './helpers';
import { dropLumber } from './forest';
import { dropMiner } from './mine';
import { fillCandidates } from './hiring';

export function buy(s: GameState, item: ItemId, n: number) {
  const price = SHOP[item];
  if (price === undefined || !canBuy(s, item) || s.coins < price * n) return false;
  if (count(s, item) + n > storageCap(s, item)) return false;
  s.coins -= price * n;
  add(s, item, n);
  return true;
}

/** What the merchant pays for one piece. */
export function sellPrice(s: GameState, key: string) {
  const { item, quality } = parseKey(key);
  const mult = quality === undefined ? 1 : QUALITY_PRICE[quality];
  return Math.max(1, Math.round(blueprintPrice(s, item) * mult));
}

/** Sell from the stock: goods come out of whichever chest holds them. */
export function sell(s: GameState, key: string, n = 1) {
  if ((stock(s)[key] ?? 0) < n) return false;
  add(s, key, -n);
  earn(s, sellPrice(s, key) * n);
  return true;
}

/** Take goods out of one particular chest and sell them (the chest window). */
export function sellFromChest(s: GameState, uid: number, key: string, n = 1) {
  const st = s.stations.find((x) => x.uid === uid && x.kind === 'chest');
  if (!st || (st.goods?.[key] ?? 0) < n) return false;
  putInChest(st, key, -n);
  earn(s, sellPrice(s, key) * n);
  return true;
}

function earn(s: GameState, gain: number) {
  s.coins += gain;
  emit({ type: 'coins', amount: gain });
}

/** Units of an item that queued and running jobs will still put in the store. */
export function pendingOutput(s: GameState, item: ItemId) {
  return s.jobs.reduce((a, j) => {
    const r = RECIPE_BY_ID[j.recipeId];
    return r.output === item ? a + r.qty : a;
  }, 0);
}

/** Is there storage room for this recipe's output, counting jobs already queued? Goods share the chests. */
export function hasRoom(s: GameState, r: RecipeDef) {
  if (r.output === null) return true;
  if (isGood(r.output)) return goodsHeld(s) + pendingGoods(s) + r.qty <= storageCap(s, r.output);
  return count(s, r.output) + pendingOutput(s, r.output) + r.qty <= storageCap(s, r.output);
}

/** Finished pieces in all chests (and any an old save still keeps loose). */
function goodsHeld(s: GameState) {
  const loose = Object.entries(s.inv).filter(([k]) => isGood(parseKey(k).item)).reduce((a, [, n]) => a + n, 0);
  // chests, and pieces left at the stations for a helper
  return s.stations.reduce((a, st) => a + chestCount(st), loose);
}

/** Finished pieces that queued and running jobs will still put in the chests. */
function pendingGoods(s: GameState) {
  return s.jobs.reduce((a, j) => {
    const r = RECIPE_BY_ID[j.recipeId];
    return r.output !== null && isGood(r.output) ? a + r.qty : a;
  }, 0);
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

/** Does the workshop have every kind of station the recipe's steps need? Optional ones aside. */
export function hasStations(s: GameState, r: RecipeDef) {
  return r.steps.every((st) => st.optional || s.stations.some((x) => x.kind === st.station));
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
  if (!r || !s.unlocked.includes(recipeId) || !hasRoom(s, r) || !hasMaterials(s, r) || !hasStations(s, r)) return false;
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
  s.bpPoints += BP_POINTS_PER_SKILL;
  log(s, `Открыт чертёж: ${r.name}.`);
  emit({ type: 'unlock' });
  return true;
}

export function buyUpgrade(s: GameState, id: UpgradeId) {
  const u = UPGRADES.find((x) => x.id === id)!;
  const repeatable = id === 'apprentice';
  if (s.coins < u.cost || (!repeatable && s.upgrades.includes(id))) return false;
  if (u.after && !s.unlocked.includes(u.after)) return false;
  if (id === 'apprentice' && smiths(s.workers).length >= MAX_WORKERS) return false;
  s.coins -= u.cost;
  if (id === 'apprentice') {
    // the first hire not working here yet
    const hire = HIRES.find((h) => !s.workers.some((w) => w.name === h.name)) ?? HIRES[0];
    const name = hire.name;
    const nw = makeWorker(s.nextId++, name, false, s.stations, hire.stats, hire.wage, rollTraits('smith', Math.random));
    Object.assign(nw, freeTile(s, nw));
    s.workers.push(nw);
    log(s, `${name} теперь работает в кузне.`);
  } else {
    s.upgrades.push(id);
    s.bpPoints += BP_POINTS_PER_SKILL;
    log(s, id === 'helpers' || id === 'engineers' ? `Изучено: «${u.name}». Их можно нанять в окне «Работники».` : id === 'lumber' ? 'Изучено: «Лесорубы». В левом нижнем углу открылся лес; лесорубов нанимают в окне «Работники».' : id === 'mining' ? 'Изучено: «Шахтёры». В левом нижнем углу открылась шахта (пока шахтёры добывают только медь); шахтёров нанимают в окне «Работники».' : id === 'mineTin' || id === 'mineCoal' || id === 'mineIron' ? `Изучено: «${u.name}». Шахтёры добывают новую руду.` : `Куплено: ${u.name}.`);
    // helpers start asking for work at once
    if (id === 'helpers' || id === 'engineers' || id === 'lumber' || id === 'mining' || id === 'hiring2') fillCandidates(s, Math.random);
  }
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

/**
 * Let a hired smith go. Whatever he was making goes back to the shared queue from the start: the
 * materials he took go back to the stores (a finished piece he was carrying goes to the chests),
 * and his personal queue becomes everyone's. The player cannot be fired.
 */
export function fireWorker(s: GameState, id: number) {
  const w = s.workers.find((x) => x.id === id);
  if (!w || w.isPlayer) return false;
  // a helper's bag goes back to the stores, the smith he was bringing to fetches himself
  dropTask(s, w);
  dropLumber(s, w);
  dropMiner(s, w);
  if (w.role === 'engineer') s.jobs = s.jobs.filter((j) => j.assignee !== id);
  const job = w.jobId === null ? undefined : s.jobs.find((j) => j.id === w.jobId);
  if (job) {
    const r = RECIPE_BY_ID[job.recipeId];
    if (job.phase === 'deliver' && r.output !== null) {
      add(s, invKey(r.output, job.quality ?? 1), r.qty);
      s.jobs = s.jobs.filter((j) => j !== job);
    } else {
      // at work the inputs are in the forge or on the anvil already: they come back whole
      if (job.phase === 'work') for (const [item, n] of Object.entries(r.inputs)) add(s, item, n ?? 0);
      else for (const [k, n] of Object.entries(job.carried)) add(s, k, n);
      Object.assign(job, { workerId: null, assignee: null, porter: null, phase: 'fetch', carried: {}, stepIndex: 0, progress: 0, quality: null, spoiled: false, stationUid: null });
    }
  }
  // an engineer's own blueprint goes with him; a smith's personal queue becomes everyone's
  for (const j of s.jobs) if (j.assignee === id) j.assignee = null;
  s.workers = s.workers.filter((x) => x !== w);
  log(s, `${w.name} больше не работает в кузне.`);
  return true;
}

/** Give a smith another name (the pencil on his info card). */
export function renameWorker(s: GameState, id: number, name: string) {
  const w = s.workers.find((x) => x.id === id);
  const n = name.trim().slice(0, 16);
  if (!w || !n) return false;
  w.name = n;
  return true;
}
