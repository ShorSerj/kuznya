// A smith's work cycle: take a job from the queues, fetch the inputs from
// the stores, work the steps at booked stations, carry the result back.
// Walking itself is in ../movement.ts.

import { ITEMS, LINING_BONUS_EVERY, QUALITY_NAMES, HARDEN_CRACK, RECIPE_BY_ID, type ItemId, type Quality, type RecipeDef, type StationId } from '../data';
import { emit } from '../events';
import { giveWay, idleSpot, walkTo } from '../movement';
import { add, chestCap, chestCount, chests, count, invKey, isGood, log, parseKey, putInChest, takeAny } from './inventory';
import { isStore, standSpot } from './layout';
import { checkLevel } from './levelup';
import { blueprintLevel } from './blueprints';
import { hasInputs, jobStation, needsMinigame, skipsStep, stepTime } from './rules';
import { crackFactor, spoilChance, xpFactor } from './traits';
import type { GameState, Job, Rng, Station, Worker } from './types';
import { deliverPiece, planOrder } from './orders';
import { goalPiece } from './tree';
import { byPreference, takesJob } from './work';
import { jobStarted, putJobBack, rest } from './workday';
import { anyHelperDoes, autoSmelt, callPorter, doesChore, helperTrip, isSmelting } from './helpers';
import { hasWindow, leaveAtWindow, orderTakes, showcases, smithCarry, viaShowcase } from './showcase';
import { coopBonus, isEngineer, isHelper, isLumberjack, isMiner, isSmith } from './workers';
import { stepLumberjack } from './forest';
import { stepMiner } from './mine';
import { enqueue } from './actions';

export function stepWorker(s: GameState, w: Worker, dt: number, rng: Rng) {
  // a woodcutter lives in the forest and has his own round there (forest.ts)
  if (isLumberjack(w)) return stepLumberjack(s, w, dt);
  if (isMiner(w)) return stepMiner(s, w, dt);
  if (w.state === 'minigame') return;
  if (giveWay(s, w, dt)) return;
  let job = w.jobId === null ? undefined : s.jobs.find((j) => j.id === w.jobId);
  // 19:00: work not begun yet waits for tomorrow; a piece already in the fire is finished
  if (job && s.dayOver && !jobStarted(job)) {
    putJobBack(s, w, job);
    job = undefined;
  }
  // a helper's trips (bringing materials, carrying pieces to the chests) come before smelting
  if (!job && isHelper(w) && helperTrip(s, w, dt)) return;
  // without helpers, a free smith carries what the orders wait for from the chests to the pickup window
  if (!job && isSmith(w) && smithCarry(s, w, dt)) return;
  if (!job && isHelper(w)) autoSmelt(s, w);
  if (!job) {
    // own queue first, then the shared one: only the kind of work he takes, in the order he prefers
    // a job whose materials are not in the store yet is skipped for now
    const ready = (j: Job) => j.workerId === null && hasInputs(s, RECIPE_BY_ID[j.recipeId]);
    // smelting is the helpers' work once one of them does it; a helper does nothing else
    const leaveSmelting = isSmith(w) && anyHelperDoes(s, 'smelt');
    const fits = (j: Job) => {
      const smelt = isSmelting(RECIPE_BY_ID[j.recipeId]);
      if (isHelper(w)) return smelt && doesChore(w, 'smelt');
      // an engineer only draws
      if (isEngineer(w)) return false;
      return !(smelt && leaveSmelting) && takesJob(w, j);
    };
    // an engineer always has a blueprint of his own to draw (nothing is spent on it), while there is a table
    if (isEngineer(w) && !s.dayOver && !s.jobs.some((j) => j.assignee === w.id)) enqueue(s, 'blueprint', false, w.id);
    job = s.dayOver
      ? undefined
      : (s.jobs.find((j) => ready(j) && j.assignee === w.id) ??
        byPreference(s, w, s.jobs.filter((j) => ready(j) && j.assignee === null && (w.isPlayer || !j.manual) && fits(j)))[0]);
    if (!job) {
      // nothing to do, or the day is over: sit down on a bench
      rest(s, w, dt);
      return;
    }
    w.idleAt = null;
    w.seat = null;
    job.workerId = w.id;
    job.phase = 'fetch';
    job.carried = {};
    job.porter = null;
    w.jobId = job.id;
  }
  const r = RECIPE_BY_ID[job.recipeId];
  if (job.phase === 'fetch') {
    // a free helper brings the materials: the smith goes straight to his station and waits there
    if (job.porter != null || callPorter(s, w, job)) return awaitPorter(s, w, job, r, dt);
    // on his own way to the stores he is at no station: a booking held now would block the others for nothing
    job.stationUid = null;
    return fetchInputs(s, w, job, r, dt);
  }
  if (job.phase === 'deliver') return deliver(s, w, job, r, dt);
  const step = r.steps[job.stepIndex];
  if (skipsStep(s, step)) return advanceStep(s, w, job);
  let st = job.stationUid === null ? undefined : s.stations.find((x) => x.uid === job.stationUid);
  if (!st || st.kind !== step.station) {
    st = freeStation(s, w, step.station);
    if (!st) {
      // every such station is taken: wait for one to free up
      job.stationUid = null;
      w.state = 'waiting';
      // wait off the tiles in front of equipment, out of everyone's way
      const spot = idleSpot(s, w, nearest(w, s.stations.filter(isStore)), true);
      if (spot) walkTo(s, w, spot, dt);
      return;
    }
    job.stationUid = st.uid;
    w.idleAt = null;
  }
  if (!walkTo(s, w, standSpot(st), dt)) {
    w.state = 'walking';
    return;
  }
  if (step.forging && job.quality === null && needsMinigame(s, w, job)) {
    w.state = 'minigame';
    return;
  }
  w.state = 'working';
  // the materials go into the forge or onto the anvil
  job.carried = {};
  job.progress += dt;
  if (job.progress < stepTime(s, r, job.stepIndex, w, jobStation(s, job))) return;
  if ((step.forging || step.shaping) && job.quality === null) {
    if (!w.isPlayer && r.level > w.level && rng() < spoilChance(w)) job.spoiled = true;
    // quality comes from the blueprint (bought with ideas), not from the smith's experience
    job.quality = (1 + blueprintLevel(s, r.id)) as Quality;
  }
  if (step.cool) emit({ type: 'quench' });
  if (step.harden) hardenEdge(s, w, job, r, rng);
  if (step.sharpen) sharpenEdge(job);
  advanceStep(s, w, job);
}

/** Waiting for a helper with the materials, at the station of the first step (booked meanwhile). */
function awaitPorter(s: GameState, w: Worker, job: Job, r: RecipeDef, dt: number) {
  if (!s.workers.some((h) => h.id === job.porter && h.task?.kind === 'restock')) {
    job.porter = null;
    return;
  }
  const kind = r.steps[job.stepIndex].station;
  let st = job.stationUid === null ? undefined : s.stations.find((x) => x.uid === job.stationUid);
  if (!st || st.kind !== kind) {
    st = freeStation(s, w, kind);
    job.stationUid = st?.uid ?? null;
  }
  if (st && !walkTo(s, w, standSpot(st), dt)) {
    w.state = 'walking';
    return;
  }
  w.state = 'idle';
}

/**
 * Cold hammering packs the edge of copper or bronze and makes it harder: the blade sells a grade higher.
 * Hammered too long the metal gets brittle, and now and then the edge cracks.
 */
function hardenEdge(s: GameState, w: Worker, job: Job, r: RecipeDef, rng: Rng) {
  if (job.quality === null || job.spoiled) return;
  const cracked = rng() < HARDEN_CRACK * crackFactor(w);
  const q = job.quality;
  job.quality = (cracked ? Math.max(0, q - 1) : Math.min(4, q + 1)) as Quality;
  if (cracked) {
    emit({ type: 'crack' });
    log(s, `${w.name}: перебил лезвие, ${r.name.toLowerCase()} дал трещину, качество хуже.`);
  }
}

/** Sharpening on the grindstone: the edge is one grade better (a spoiled piece stays as it is). */
function sharpenEdge(job: Job) {
  if (job.quality === null || job.spoiled) return;
  job.quality = Math.min(4, job.quality + 1) as Quality;
}

/**
 * The closest station of a kind that is free to use: no other smith has booked it, and nobody stands on its
 * work tile for another station (two anvils facing each other share the tile in between: with one busy,
 * the other is not free either, or the smith would stand in a queue next to a "free" anvil).
 */
function freeStation(s: GameState, w: Worker, kind: StationId) {
  const used = s.jobs.filter((j) => j.workerId !== null && j.workerId !== w.id && j.stationUid !== null);
  const spots = used.flatMap((j) => {
    const st = s.stations.find((x) => x.uid === j.stationUid);
    return st ? [standSpot(st)] : [];
  });
  const free = (x: Station) => {
    const p = standSpot(x);
    return !used.some((j) => j.stationUid === x.uid) && !spots.some((q) => Math.abs(q.x - p.x) < 1 && Math.abs(q.y - p.y) < 1);
  };
  return nearest(w, s.stations.filter((x) => x.kind === kind && free(x)));
}

export function nearest(w: Worker, list: Station[]) {
  let best: Station | undefined;
  let bestD = Infinity;
  for (const st of list) {
    const p = standSpot(st);
    const d = Math.hypot(p.x - w.x, p.y - w.y);
    if (d < bestD) {
      bestD = d;
      best = st;
    }
  }
  return best;
}

/** Stores a smith can take this item from: its own resource storage or a general one; for goods, chests holding it. */
export function storesFor(s: GameState, item: ItemId) {
  if (isGood(item)) return chests(s).filter((st) => Object.keys(st.goods ?? {}).some((k) => parseKey(k).item === item));
  return s.stations.filter((st) => st.kind === 'storage' || (st.kind === 'bin' && st.item === item));
}

/**
 * Where a finished piece goes: a piece an order takes to the pickup window, unless helpers carry from the chests;
 * else the nearest chest with room (the nearest one at all when every chest is full); materials to their storage.
 */
function dropFor(s: GameState, w: Worker, job: Job, item: ItemId, n: number) {
  if (!isGood(item)) return nearest(w, storesFor(s, item));
  if (hasWindow(s) && !viaShowcase(s) && orderTakes(s, job.orderId, job.quality ?? 1)) return nearest(w, showcases(s));
  const box = chests(s);
  return nearest(w, box.filter((st) => chestCount(st) + n <= chestCap(st))) ?? nearest(w, box);
}

/** Input items the smith still has to pick up for a job. */
export function missingInputs(job: Job, r: RecipeDef) {
  const held: Partial<Record<ItemId, number>> = {};
  for (const [k, n] of Object.entries(job.carried)) {
    const it = parseKey(k).item;
    held[it] = (held[it] ?? 0) + n;
  }
  return (Object.entries(r.inputs) as [ItemId, number][])
    .map(([item, n]) => [item, n - (held[item] ?? 0)] as const)
    .filter(([, n]) => n > 0);
}

/** Walk to the stores and pick up the inputs, one storage at a time. */
function fetchInputs(s: GameState, w: Worker, job: Job, r: RecipeDef, dt: number) {
  const missing = missingInputs(job, r);
  if (missing.length === 0) {
    job.phase = 'work';
    return;
  }
  const [item] = missing[0];
  const st = nearest(w, storesFor(s, item));
  if (!st) return giveUp(s, w, job, r);
  if (!walkTo(s, w, standSpot(st), dt)) {
    w.state = 'walking';
    return;
  }
  // someone took the materials meanwhile: put back what he holds, try later
  const short = missing.some(([it, n]) => count(s, it) < n);
  if (short) return giveUp(s, w, job, r);
  // pick up everything this storage holds for the job
  for (const [it, n] of missing) {
    if (!storesFor(s, it).includes(st)) continue;
    for (const [k, t] of Object.entries(takeAny(s, it, n))) job.carried[k] = (job.carried[k] ?? 0) + t;
  }
  w.state = 'walking';
}

/** Not enough materials at the store: the job goes back to its queue. */
function giveUp(s: GameState, w: Worker, job: Job, r: RecipeDef) {
  for (const [k, n] of Object.entries(job.carried)) add(s, k, n);
  job.carried = {};
  job.workerId = null;
  job.phase = 'fetch';
  w.jobId = null;
  w.state = 'idle';
  log(s, `${w.name}: не хватило материалов на «${r.name}», задача ждёт в очереди.`);
}

/** Carry the finished piece to the nearest storage or chest that takes it. */
function deliver(s: GameState, w: Worker, job: Job, r: RecipeDef, dt: number) {
  const st = r.output === null ? undefined : dropFor(s, w, job, r.output, r.qty);
  if (st && !walkTo(s, w, standSpot(st), dt)) {
    w.state = 'walking';
    return;
  }
  finishJob(s, w, job, r, st);
}

export function advanceStep(s: GameState, w: Worker, job: Job) {
  const r = RECIPE_BY_ID[job.recipeId];
  // a lined smelter loses less ore to slag: every Nth melt gives one more ingot
  const smelter = jobStation(s, job);
  if (smelter?.kind === 'smelter' && smelter.lvl === 2 && r.output && !job.spoiled) {
    smelter.melts = (smelter.melts ?? 0) + 1;
    if (smelter.melts % LINING_BONUS_EVERY === 0) {
      add(s, r.output, 1);
      log(s, `Обмазка сберегла руду: лишний слиток (${ITEMS[r.output].name.toLowerCase()}).`);
    }
  }
  job.stepIndex += 1;
  job.progress = 0;
  job.stationUid = null;
  if (job.stepIndex < r.steps.length) {
    w.state = 'working';
    return;
  }
  // every step done: from now on he carries the piece to the store
  w.state = 'walking';
  if (r.output === null) {
    // a blueprint: nothing to carry, the ideas come right away
    emit({ type: 'jobDone', station: r.steps[r.steps.length - 1].station, spoiled: false });
    finishJob(s, w, job, r);
    return;
  }
  emit({ type: 'jobDone', station: r.steps[r.steps.length - 1].station, spoiled: job.spoiled });
  if (job.spoiled) {
    // scrap stays at the station, nothing to carry
    s.jobs = s.jobs.filter((j) => j !== job);
    w.jobId = null;
    w.state = 'idle';
    log(s, `${w.name}: брак, ${r.name} не получился. Рецепт ему пока не по силам.`);
    return;
  }
  job.phase = 'deliver';
}

function finishJob(s: GameState, w: Worker, job: Job, r: RecipeDef, at?: Station) {
  s.jobs = s.jobs.filter((j) => j !== job);
  w.jobId = null;
  w.state = 'idle';
  if (r.output === null) {
    const n = ideasFor(s, w, r.ideas ?? 0);
    s.knowledge += n;
    log(s, `${w.name}: готов ${r.name.toLowerCase()}, +${n} ${ideasWord(n)}.`);
    gainXp(s, w, 5);
    return;
  }
  const q = job.quality ?? 1;
  const qText = ITEMS[r.output].hasQuality ? ` (${QUALITY_NAMES[q]})` : '';
  // a piece made for an order: at the pickup window to that customer (or another who takes it); a poor one,
  // or one whose order is gone, to the chest; with helpers to carry, every piece to the chest
  const key = invKey(r.output, q);
  if (at?.kind === 'showcase') {
    const given = leaveAtWindow(s, at, job.orderId, key, r.qty);
    log(s, `${w.name}: готово — ${r.name}${qText}, ${given ? 'отдал заказчику в окне выдачи' : 'оставил у окна выдачи'}.`);
  } else if (job.orderId != null && !hasWindow(s) && deliverPiece(s, job.orderId, q, r.qty)) {
    log(s, `${w.name}: готово — ${r.name}${qText}, отдал заказчику.`);
  } else {
    // into the chest he walked to; without one (cannot happen in play) wherever add() puts it
    if (at && isGood(r.output)) putInChest(at, key, r.qty);
    else add(s, key, r.qty);
    const forOrder = orderTakes(s, job.orderId, q);
    const poor = job.orderId == null ? '' : forOrder ? ' Помощник отнесёт к окну выдачи.' : ' Для заказа не годится.';
    const where = isGood(r.output) ? 'положил в сундук' : 'отнёс на склад';
    log(s, `${w.name}: готово — ${r.name}${qText}, ${where}.${poor}`);
    // too poor for its order: make another for it, until one passes
    const o = s.orders.find((x) => x.id === job.orderId && x.accepted);
    if (o && q < o.minQuality) {
      const plan = planOrder(s, o);
      if (plan.queued > 0) log(s, `Качество не подошло заказчику: ${ITEMS[o.item].name} куётся заново.`);
    }
  }
  goalPiece(s, r.output, q, r.qty);
  if (r.level > 0 && q >= 1) s.mastery[r.id] = (s.mastery[r.id] ?? 0) + 1;
  if (!s.crafted.includes(r.output)) {
    s.crafted.push(r.output);
    s.knowledge += 2;
    log(s, `Первое изделие «${r.name}»: +2 идеи.`);
  }
  gainXp(s, w, 5 + 10 * r.level);
}

/** Ideas a finished blueprint pays: an engineer's cooperation bonus (a fraction) is paid out when it adds up to a whole idea. */
function ideasFor(s: GameState, w: Worker, base: number) {
  if (!isEngineer(w)) return base;
  const part = (w.ideaPart ?? 0) + base * (1 + coopBonus(s.workers, w));
  const whole = Math.floor(part + 1e-9);
  w.ideaPart = part - whole;
  return whole;
}

/** «идея», «идеи», «идей» for a count. */
export function ideasWord(n: number) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return 'идей';
  if (b === 1) return 'идея';
  if (b >= 2 && b <= 4) return 'идеи';
  return 'идей';
}

export function gainXp(s: GameState, w: Worker, xp: number) {
  w.xp += Math.round(xp * xpFactor(w));
  checkLevel(s, w);
}
