// Game state and all rules that change it. Pure TypeScript, no rendering:
// the Pixi scene and the React UI both read this, and tests drive it directly.

import {
  APPRENTICE_WAGE,
  DAY_SECONDS,
  ITEMS,
  MASTERY_CRAFTS,
  MASTERY_SKILL_GAP,
  QUALITY_NAMES,
  QUALITY_PRICE,
  RECIPES,
  RECIPE_BY_ID,
  BIN_CAP,
  DEFAULT_LAYOUT,
  GRID_H,
  GRID_W,
  MATERIALS,
  REFUND,
  SHOP,
  STATION_DEFS,
  STORAGE_CAP,
  UPGRADES,
  type ItemId,
  type Quality,
  type RecipeDef,
  type StationId,
  type StationKind,
  type UpgradeId,
} from './data';
import { emit } from './events';
import { freeTile, giveWay, idleSpot, walkTo } from './movement';

export type Rng = () => number;

/** 'waiting' = every station the next step needs is taken by other smiths. */
export type WorkerState = 'idle' | 'walking' | 'waiting' | 'working' | 'minigame';

/** A piece of equipment standing in the workshop. */
export interface Station {
  uid: number;
  kind: StationKind;
  /** Top-left tile of the footprint. */
  x: number;
  y: number;
  /** For a resource storage: the material it holds. */
  item?: ItemId;
  /** Which side the smith stands on; missing means 0 (in front, below). */
  rot?: Rot;
}

/** Side of a station where its work tile is: 0 below, 1 left, 2 above, 3 right (clockwise). */
export type Rot = 0 | 1 | 2 | 3;

export interface Worker {
  id: number;
  name: string;
  isPlayer: boolean;
  level: number;
  xp: number;
  x: number;
  y: number;
  state: WorkerState;
  jobId: number | null;
  // Walking (transient, see movement.ts): the step in progress, the planned
  // route and its goal tile, time stuck, who is in the way, who asked us to
  // step aside, where we wait when idle.
  seg?: { x: number; y: number } | null;
  path?: { x: number; y: number }[];
  goal?: string;
  waitT?: number;
  blockedBy?: number | null;
  yieldFor?: number | null;
  idleAt?: { x: number; y: number } | null;
  pauseT?: number;
  detour?: { x: number; y: number }[];
}

export interface Job {
  id: number;
  recipeId: string;
  /** Player asked to forge by hand even though the recipe is mastered. */
  manual: boolean;
  /** Smith whose personal queue holds the job; null = any free smith. */
  assignee: number | null;
  workerId: number | null;
  stepIndex: number;
  progress: number;
  /** Quality decided at the forging step (mini-game or auto roll). */
  quality: Quality | null;
  spoiled: boolean;
  /** Station booked for the current step: no other smith may use it. */
  stationUid: number | null;
  /**
   * fetch: the smith walks to the stores and picks up the inputs;
   * work: steps at the stations; deliver: he carries the result back.
   */
  phase: JobPhase;
  /** Inputs the smith has already picked up and holds (inventory keys). */
  carried: Record<string, number>;
}

export type JobPhase = 'fetch' | 'work' | 'deliver';

export interface Order {
  id: number;
  item: ItemId;
  qty: number;
  minQuality: Quality;
  reward: number;
  expiresAt: number;
}

export interface GameState {
  version: 1;
  time: number;
  coins: number;
  knowledge: number;
  /** Key = item id, or `${itemId}@${quality}` for items with quality. */
  inv: Record<string, number>;
  unlocked: string[];
  upgrades: UpgradeId[];
  stations: Station[];
  workers: Worker[];
  jobs: Job[];
  orders: Order[];
  /** Good crafts per recipe, drives mastery. */
  mastery: Record<string, number>;
  /** Items crafted at least once (first craft gives knowledge). */
  crafted: ItemId[];
  log: string[];
  nextId: number;
  paidDays: number;
  nextOrderAt: number;
}

const ORDER_EVERY = 25;
const ORDER_TTL = 180;
const MAX_ORDERS = 3;

function defaultStations(): Station[] {
  return DEFAULT_LAYOUT.map((p, i) => ({ uid: -(i + 1), ...p }));
}

export function newGame(): GameState {
  const stations = defaultStations();
  return {
    version: 1,
    time: 0,
    coins: 60,
    knowledge: 0,
    inv: { copper_ore: 6, coal: 4, wood: 2 },
    unlocked: RECIPES.filter((r) => r.unlockCost === 0).map((r) => r.id),
    upgrades: [],
    stations,
    workers: [makeWorker(1, 'Вы', true, stations)],
    jobs: [],
    orders: [],
    mastery: {},
    crafted: [],
    log: ['Вы открыли кузню. Купите руду и уголь, переплавьте их в слитки.'],
    nextId: 2,
    paidDays: 0,
    nextOrderAt: 8,
  };
}

function makeWorker(id: number, name: string, isPlayer: boolean, stations: Station[]): Worker {
  const st = stations.find((x) => x.kind === 'storage') ?? stations[0];
  const home = st ? standSpot(st) : { x: 1, y: GRID_H - 2 };
  return { id, name, isPlayer, level: 1, xp: 0, x: home.x, y: home.y, state: 'idle', jobId: null };
}

/** Width and height in tiles of a station turned this way. */
export function footprint(kind: StationKind, rot: Rot = 0) {
  const w = STATION_DEFS[kind].w;
  return rot % 2 === 0 ? { w, h: 1 } : { w: 1, h: w };
}

/** Where a worker stands to use a station: centred on its work side. */
export function standSpot(st: Station) {
  const rot = st.rot ?? 0;
  const f = footprint(st.kind, rot);
  const cx = st.x + (f.w - 1) / 2;
  const cy = st.y + (f.h - 1) / 2;
  if (rot === 0) return { x: cx, y: st.y + 1 };
  if (rot === 2) return { x: cx, y: st.y - 1 };
  if (rot === 1) return { x: st.x - 1, y: cy };
  return { x: st.x + 1, y: cy };
}

// ---------- workshop layout ----------

export function stationName(st: Station) {
  return st.kind === 'bin' && st.item ? `Склад: ${ITEMS[st.item].name.toLowerCase()}` : STATION_DEFS[st.kind].name;
}

/** Tiles taken by a station: its footprint and the line on its work side where smiths stand. */
export function tilesOf(kind: StationKind, x: number, y: number, rot: Rot = 0) {
  const f = footprint(kind, rot);
  const body: [number, number][] = [];
  const front: [number, number][] = [];
  for (let i = 0; i < f.w; i++) for (let j = 0; j < f.h; j++) body.push([x + i, y + j]);
  for (let i = 0; i < STATION_DEFS[kind].w; i++) {
    if (rot === 0) front.push([x + i, y + 1]);
    else if (rot === 2) front.push([x + i, y - 1]);
    else if (rot === 1) front.push([x - 1, y + i]);
    else front.push([x + 1, y + i]);
  }
  return { body, front };
}

const key = ([x, y]: [number, number]) => `${x},${y}`;
/** Row 0 is the back wall: everything must stay on the floor. */
const onFloor = ([x, y]: [number, number]) => x >= 0 && x < GRID_W && y >= 1 && y < GRID_H;

/** Can a station of this kind, turned by rot, go with its top-left tile at (x, y)? */
export function canPlace(s: GameState, kind: StationKind, x: number, y: number, ignoreUid?: number, rot: Rot = 0) {
  const mine = tilesOf(kind, x, y, rot);
  if (!mine.body.every(onFloor) || !mine.front.every(onFloor)) return false;
  const taken = new Set<string>();
  const blocked = new Set<string>();
  for (const st of s.stations) {
    if (st.uid === ignoreUid) continue;
    const t = tilesOf(st.kind, st.x, st.y, st.rot);
    t.body.forEach((p) => {
      taken.add(key(p));
      blocked.add(key(p));
    });
    t.front.forEach((p) => blocked.add(key(p)));
  }
  // own footprint may not cover anything; own work tiles may not cover equipment
  return mine.body.every((p) => !blocked.has(key(p))) && mine.front.every((p) => !taken.has(key(p)));
}

/** Station whose footprint covers this tile. */
export function stationAt(s: GameState, x: number, y: number) {
  return s.stations.find((st) => {
    const f = footprint(st.kind, st.rot);
    return x >= st.x && x < st.x + f.w && y >= st.y && y < st.y + f.h;
  });
}

/** A smith has booked this station for a job. */
export function stationBusy(s: GameState, uid: number) {
  return s.jobs.some((j) => j.workerId !== null && j.stationUid === uid);
}

export function build(s: GameState, kind: StationKind, x: number, y: number, item?: ItemId, rot: Rot = 0) {
  const def = STATION_DEFS[kind];
  if (s.coins < def.cost || !canPlace(s, kind, x, y, undefined, rot)) return false;
  if (kind === 'bin' && (!item || !MATERIALS.includes(item))) return false;
  s.coins -= def.cost;
  const st: Station = { uid: s.nextId++, kind, x, y };
  if (kind === 'bin') st.item = item;
  if (rot) st.rot = rot;
  s.stations.push(st);
  log(s, `Построено: ${stationName(st)}.`);
  return true;
}

export function moveStation(s: GameState, uid: number, x: number, y: number, rot?: Rot) {
  const st = s.stations.find((x) => x.uid === uid);
  if (!st) return false;
  const r = rot ?? st.rot ?? 0;
  if (stationBusy(s, uid) || !canPlace(s, st.kind, x, y, uid, r)) return false;
  st.x = x;
  st.y = y;
  if (r) st.rot = r;
  else delete st.rot;
  return true;
}

/** Why a station cannot be taken down, or null if it can. */
export function removeBlocker(s: GameState, uid: number): string | null {
  const st = s.stations.find((x) => x.uid === uid);
  if (!st) return 'нет такого';
  if (stationBusy(s, uid)) return 'занято кузнецом';
  if (st.kind !== 'bin' && s.stations.filter((x) => x.kind === st.kind).length === 1) return 'последний такой';
  return null;
}

/** Take equipment down; half its price comes back. */
export function removeStation(s: GameState, uid: number) {
  if (removeBlocker(s, uid) !== null) return false;
  const st = s.stations.find((x) => x.uid === uid)!;
  const back = Math.floor(STATION_DEFS[st.kind].cost * REFUND);
  s.stations = s.stations.filter((x) => x !== st);
  s.coins += back;
  log(s, `Разобрано: ${stationName(st)}, +${back} монет.`);
  return true;
}

/** How much of a material the workshop can hold; Infinity for finished goods. */
export function storageCap(s: GameState, item: ItemId) {
  if (!MATERIALS.includes(item)) return Infinity;
  return s.stations.reduce(
    (a, st) => a + (st.kind === 'storage' ? STORAGE_CAP : st.kind === 'bin' && st.item === item ? BIN_CAP : 0),
    0,
  );
}

// ---------- helpers ----------

export function invKey(item: ItemId, q?: Quality) {
  return ITEMS[item].hasQuality ? `${item}@${q ?? 1}` : item;
}

export function parseKey(key: string): { item: ItemId; quality?: Quality } {
  const [item, q] = key.split('@');
  return { item: item as ItemId, quality: q === undefined ? undefined : (Number(q) as Quality) };
}

export function count(s: GameState, item: ItemId) {
  return Object.entries(s.inv)
    .filter(([k]) => parseKey(k).item === item)
    .reduce((a, [, n]) => a + n, 0);
}

function add(s: GameState, key: string, n: number) {
  s.inv[key] = (s.inv[key] ?? 0) + n;
  if (s.inv[key] <= 0) delete s.inv[key];
}

function log(s: GameState, msg: string) {
  s.log.unshift(msg);
  if (s.log.length > 30) s.log.length = 30;
}

export function xpForNext(level: number) {
  return 50 * level;
}

export function hasInputs(s: GameState, r: RecipeDef) {
  return Object.entries(r.inputs).every(([item, n]) => count(s, item as ItemId) >= (n ?? 0));
}

export function isMastered(s: GameState, w: Worker, r: RecipeDef) {
  if (r.level === 0) return true;
  return (s.mastery[r.id] ?? 0) >= MASTERY_CRAFTS || w.level >= r.level + MASTERY_SKILL_GAP;
}

export function needsMinigame(s: GameState, w: Worker, job: Job) {
  const r = RECIPE_BY_ID[job.recipeId];
  if (!w.isPlayer || r.level === 0) return false;
  return job.manual || !isMastered(s, w, r);
}

export function stepTime(s: GameState, r: RecipeDef, i: number) {
  // past the last step (carrying the piece to the store): the last step's time
  const step = r.steps[Math.min(i, r.steps.length - 1)];
  const fast = step.station === 'forge' && s.upgrades.includes('bellows');
  return fast ? step.time * 0.75 : step.time;
}

export function canUnlock(s: GameState, r: RecipeDef) {
  if (s.unlocked.includes(r.id)) return false;
  if (r.requires && !s.upgrades.includes(r.requires)) return false;
  if (r.after && !s.unlocked.includes(r.after)) return false;
  return s.knowledge >= r.unlockCost;
}

/** Score 0..1 from the mini-game to a quality grade. */
export function scoreToQuality(score: number): Quality {
  if (score < 0.3) return 0;
  if (score < 0.55) return 1;
  if (score < 0.75) return 2;
  if (score < 0.92) return 3;
  return 4;
}

/** Quality when a worker forges on their own. */
export function autoQuality(w: Worker, r: RecipeDef, rng: Rng): Quality {
  const gap = w.level - r.level;
  const roll = 1 + gap * 0.5 + (rng() * 1.6 - 0.7);
  return Math.max(0, Math.min(gap >= 2 ? 4 : 3, Math.round(roll))) as Quality;
}

// ---------- player actions ----------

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
 * Queue a craft for a smith (or for anyone when assignee is null).
 * Nothing leaves the store here: the smith carries the inputs off himself
 * when he takes the job. A job may wait in the queue for materials.
 * Manual jobs go to the player.
 */
export function enqueue(s: GameState, recipeId: string, manual = false, assignee: number | null = null) {
  const r = RECIPE_BY_ID[recipeId];
  if (!r || !s.unlocked.includes(recipeId) || !hasRoom(s, r)) return false;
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

/** Remove n of an item, lowest quality first. Returns the keys taken. */
function takeAny(s: GameState, item: ItemId, n: number) {
  const took: Record<string, number> = {};
  const keys = Object.keys(s.inv)
    .filter((k) => parseKey(k).item === item)
    .sort((a, b) => (parseKey(a).quality ?? 0) - (parseKey(b).quality ?? 0));
  for (const k of keys) {
    const t = Math.min(n, s.inv[k]);
    add(s, k, -t);
    took[k] = (took[k] ?? 0) + t;
    n -= t;
    if (n === 0) break;
  }
  return took;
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

export function fulfill(s: GameState, orderId: number) {
  const o = s.orders.find((x) => x.id === orderId);
  if (!o) return false;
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

// ---------- simulation ----------

export function tick(s: GameState, dt: number, rng: Rng = Math.random) {
  s.time += dt;
  payWages(s);
  updateOrders(s, rng);
  for (const w of s.workers) stepWorker(s, w, dt, rng);
}

function payWages(s: GameState) {
  const day = Math.floor(s.time / DAY_SECONDS);
  if (day <= s.paidDays) return;
  s.paidDays = day;
  const n = s.workers.filter((w) => !w.isPlayer).length;
  if (n === 0) return;
  const wage = n * APPRENTICE_WAGE;
  s.coins -= wage;
  log(s, `День ${day}: жалованье подмастерьям −${wage} монет.`);
}

function updateOrders(s: GameState, rng: Rng) {
  const before = s.orders.length;
  s.orders = s.orders.filter((o) => o.expiresAt > s.time);
  if (s.orders.length < before) {
    log(s, 'Заказчик не дождался и ушёл.');
    emit({ type: 'orderLost' });
  }
  if (s.time < s.nextOrderAt) return;
  s.nextOrderAt = s.time + ORDER_EVERY;
  if (s.orders.length >= MAX_ORDERS) return;
  const pool = RECIPES.filter((r) => s.unlocked.includes(r.id) && ITEMS[r.output].hasQuality);
  if (pool.length === 0) return;
  const r = pool[Math.floor(rng() * pool.length)];
  const qty = 1 + Math.floor(rng() * 3);
  const minQuality: Quality = rng() < 0.3 ? 2 : 1;
  const reward = Math.round(ITEMS[r.output].price * qty * (minQuality === 2 ? 2 : 1.5));
  s.orders.push({ id: s.nextId++, item: r.output, qty, minQuality, reward, expiresAt: s.time + ORDER_TTL });
  log(s, `Новый заказ: ${ITEMS[r.output].name} × ${qty}.`);
  emit({ type: 'order' });
}

function stepWorker(s: GameState, w: Worker, dt: number, rng: Rng) {
  if (w.state === 'minigame') return;
  if (giveWay(s, w, dt)) return;
  let job = w.jobId === null ? undefined : s.jobs.find((j) => j.id === w.jobId);
  if (!job) {
    // own queue first, then the shared one
    // a job whose materials are not in the store yet is skipped for now
    const ready = (j: Job) => j.workerId === null && hasInputs(s, RECIPE_BY_ID[j.recipeId]);
    job =
      s.jobs.find((j) => ready(j) && j.assignee === w.id) ??
      s.jobs.find((j) => ready(j) && j.assignee === null && (w.isPlayer || !j.manual));
    if (!job) {
      w.jobId = null;
      w.state = 'idle';
      const home = nearest(w, s.stations.filter((x) => x.kind === 'storage'));
      const spot = idleSpot(s, w, home);
      if (spot) walkTo(s, w, spot, dt);
      return;
    }
    w.idleAt = null;
    job.workerId = w.id;
    job.phase = 'fetch';
    job.carried = {};
    w.jobId = job.id;
  }
  const r = RECIPE_BY_ID[job.recipeId];
  if (job.phase === 'fetch') return fetchInputs(s, w, job, r, dt);
  if (job.phase === 'deliver') return deliver(s, w, job, r, dt);
  const step = r.steps[job.stepIndex];
  let st = job.stationUid === null ? undefined : s.stations.find((x) => x.uid === job.stationUid);
  if (!st || st.kind !== step.station) {
    st = freeStation(s, w, step.station);
    if (!st) {
      // every such station is taken: wait for one to free up
      job.stationUid = null;
      w.state = 'waiting';
      // wait off the tiles in front of equipment, out of everyone's way
      const spot = idleSpot(s, w, nearest(w, s.stations.filter((x) => x.kind === 'storage')), true);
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
  if (job.progress < stepTime(s, r, job.stepIndex)) return;
  if (step.forging && job.quality === null) {
    if (!w.isPlayer && r.level > w.level && rng() < 0.3) job.spoiled = true;
    job.quality = autoQuality(w, r, rng);
  }
  advanceStep(s, w, job);
}

/** The closest station of a kind that no other smith has booked. */
function freeStation(s: GameState, w: Worker, kind: StationId) {
  const booked = new Set(
    s.jobs.filter((j) => j.workerId !== null && j.workerId !== w.id).map((j) => j.stationUid),
  );
  return nearest(
    w,
    s.stations.filter((x) => x.kind === kind && !booked.has(x.uid)),
  );
}

function nearest(w: Worker, list: Station[]) {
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

/** Stores a smith can take this item from or put it into: its own resource storage or a general one. */
function storesFor(s: GameState, item: ItemId) {
  return s.stations.filter((st) => st.kind === 'storage' || (st.kind === 'bin' && st.item === item));
}

/** Input items the smith still has to pick up for a job. */
function missingInputs(job: Job, r: RecipeDef) {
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

/** Carry the finished piece to the nearest storage that takes it. */
function deliver(s: GameState, w: Worker, job: Job, r: RecipeDef, dt: number) {
  const st = nearest(w, storesFor(s, r.output));
  if (st && !walkTo(s, w, standSpot(st), dt)) {
    w.state = 'walking';
    return;
  }
  finishJob(s, w, job, r);
}

function advanceStep(s: GameState, w: Worker, job: Job) {
  const r = RECIPE_BY_ID[job.recipeId];
  job.stepIndex += 1;
  job.progress = 0;
  job.stationUid = null;
  if (job.stepIndex < r.steps.length) {
    w.state = 'working';
    return;
  }
  // every step done: from now on he carries the piece to the store
  w.state = 'walking';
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

function finishJob(s: GameState, w: Worker, job: Job, r: RecipeDef) {
  s.jobs = s.jobs.filter((j) => j !== job);
  w.jobId = null;
  w.state = 'idle';
  const q = job.quality ?? 1;
  add(s, invKey(r.output, q), r.qty);
  const qText = ITEMS[r.output].hasQuality ? ` (${QUALITY_NAMES[q]})` : '';
  log(s, `${w.name}: готово — ${r.name}${qText}, отнёс на склад.`);
  if (r.level > 0 && q >= 1) s.mastery[r.id] = (s.mastery[r.id] ?? 0) + 1;
  if (!s.crafted.includes(r.output)) {
    s.crafted.push(r.output);
    s.knowledge += 2;
    log(s, `Первое изделие «${r.name}»: +2 знания.`);
  }
  gainXp(s, w, 5 + 10 * r.level);
}

function gainXp(s: GameState, w: Worker, xp: number) {
  w.xp += xp;
  while (w.xp >= xpForNext(w.level)) {
    w.xp -= xpForNext(w.level);
    w.level += 1;
    log(s, `${w.name}: навык ковки вырос до ${w.level}.`);
    emit({ type: 'levelUp' });
  }
}

/** What a smith holds in his hands right now: item and amount, for the scene and the queue panel. */
export function carrying(s: GameState, w: Worker): { item: ItemId; n: number }[] {
  const job = w.jobId === null ? undefined : s.jobs.find((j) => j.id === w.jobId);
  if (!job) return [];
  const r = RECIPE_BY_ID[job.recipeId];
  if (job.phase === 'deliver') return [{ item: r.output, n: r.qty }];
  if (job.phase === 'work' && w.state === 'walking' && job.stepIndex > 0) return [{ item: r.output, n: 0 }];
  const out: { item: ItemId; n: number }[] = [];
  for (const [k, n] of Object.entries(job.carried)) {
    const it = parseKey(k).item;
    const e = out.find((x) => x.item === it);
    if (e) e.n += n;
    else out.push({ item: it, n });
  }
  return out;
}

/** One-line description of what a smith is doing, for tooltips and the queue panel. */
export function activity(s: GameState, w: Worker): string {
  const job = w.jobId === null ? undefined : s.jobs.find((j) => j.id === w.jobId);
  if (w.state === 'minigame') return 'ждёт вас';
  if (w.state === 'waiting') return 'ждёт свободное место';
  if (!job) return 'без дела';
  const held = carrying(s, w);
  const list = held.map((x) => (x.n > 0 ? `${ITEMS[x.item].name.toLowerCase()} ×${x.n}` : 'заготовку')).join(', ');
  if (job.phase === 'fetch') return held.length ? `несёт ${list}` : 'идёт на склад за материалами';
  if (job.phase === 'deliver') return `несёт на склад: ${list}`;
  if (w.state === 'walking') return held.length ? `несёт ${list}` : 'идёт к станку';
  return 'работает';
}

// ---------- save / load ----------

const SAVE_KEY = 'kuznya-save-v1';

export function save(s: GameState) {
  localStorage.setItem(SAVE_KEY, JSON.stringify(s));
}

export function load(): GameState {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const s = JSON.parse(raw) as GameState;
      if (s.version === 1) {
        // A mini-game in progress is not saved: restart that step.
        for (const w of s.workers) if (w.state === 'minigame') w.state = 'walking';
        // saves from before personal queues: everything goes to the shared one
        for (const j of s.jobs) j.assignee ??= j.manual ? s.workers.find((w) => w.isPlayer)!.id : null;
        // saves from before building: the old fixed layout, no bookings
        s.stations ??= defaultStations();
        for (const j of s.jobs) j.stationUid ??= null;
        // saves from before carrying: queued jobs had their inputs taken already
        for (const j of s.jobs) {
          if (j.phase) continue;
          j.carried = {};
          if (j.workerId === null) {
            for (const [item, n] of Object.entries(RECIPE_BY_ID[j.recipeId].inputs)) add(s, item, n ?? 0);
            j.phase = 'fetch';
          } else j.phase = 'work';
        }
        return s;
      }
    }
  } catch {
    // corrupt save: start fresh
  }
  return newGame();
}

export function resetSave() {
  localStorage.removeItem(SAVE_KEY);
}
