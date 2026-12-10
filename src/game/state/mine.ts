// The mine: miners break a load of rock out of an ore vein with the pickaxe, carry it to the crushing stone,
// crush it into ore and load the ore cart. At the start of each new day the cart goes to the forge's ore crates
// (startNextDay). Same shape as the forest (forest.ts): one tick runs both, after 19:00 they finish the round and go to bed.

import { DAY_SECONDS, ITEMS, MINE, STAT_BASE } from '../data';
import { WALK_SPEED } from '../movement';
import { MINE_ORES, VEINS, VEIN_BY_ID, defaultMineItems, standByVein, standOf, type MineItem, type MineKind, type MineOre } from '../mineMap';
import type { Spot } from '../forestMap';
import { add, count, log } from './inventory';
import { maxEnergy } from './forest';
import { gainXp } from './jobs';
import { storageCap } from './layout';
import { moodFactor } from './mood';
import { hitsBonus } from './traits';
import type { GameState, MineTask, Miner, Worker } from './types';
import { miners, statOf, walkFactor } from './workers';

/** Pickaxe blows to break a vein's load: fewer with «Добыча» (the info card shows them). */
export const digHits = (w: Worker) => Math.max(3, MINE.hitsVein - (statOf(w, 'dig') - STAT_BASE) * 2 - hitsBonus(w));
/** Seconds he crushes a load: a second less for each point of «Дробление» above the baseline. */
export const crushSeconds = (w: Worker) => Math.max(2, MINE.crush - (statOf(w, 'crush') - STAT_BASE));

export const digTime = (w: Worker) => digHits(w) * MINE.hit * moodFactor(w);
const crushTime = (w: Worker) => crushSeconds(w) * moodFactor(w);

/** Seconds a full round takes him with nothing in the way, for the info card and the tests. */
export const mineRoundSeconds = (w: Worker) => digTime(w) + crushTime(w);

/** Ore a miner brings in a working day of `seconds` (walking counted as 12 s a round, sleep as the stamina allows). */
export function orePerDay(w: Worker, seconds: number) {
  const work = mineRoundSeconds(w) + 12;
  const awake = MINE.tire / (MINE.tire + MINE.sleep);
  return Math.floor((seconds * awake) / work) * MINE.yield;
}

const dayOf = (s: GameState) => Math.floor(s.time / DAY_SECONDS);
const sum = (r: Partial<Record<MineOre, number>>) => MINE_ORES.reduce((a, o) => a + (r[o] ?? 0), 0);
/** Ore in the cart, all kinds. */
export const cartTotal = (s: GameState) => sum(s.mine.cart);

export function minerOf(w: Worker): Miner {
  return (w.mn ??= { ...standOf(defaultMineItems()[1]), phase: null, t: 0, vein: null, ore: null, carry: null, slot: 0 });
}

export const mineItems = (s: GameState) => (s.mine.items ??= defaultMineItems());

export function nearestMineItem(s: GameState, kind: MineKind, from: Spot): MineItem | undefined {
  let best: MineItem | undefined;
  let bestD = Infinity;
  for (const it of mineItems(s)) {
    if (it.kind !== kind) continue;
    const p = standOf(it);
    const d = Math.hypot(p.x - from.x, p.y - from.y);
    if (d < bestD) {
      bestD = d;
      best = it;
    }
  }
  return best;
}

/** His bedroll: the first for the first miner, the second for the second; with too few they share. */
export function mineBedOf(s: GameState, w: Worker) {
  const beds = mineItems(s).filter((i) => i.kind === 'bedroll').sort((a, b) => b.uid - a.uid);
  return beds[Math.max(0, miners(s.workers).indexOf(w)) % Math.max(1, beds.length)];
}

function walkItem(s: GameState, w: Worker, kind: MineKind, dt: number) {
  const m = minerOf(w);
  let it = mineItems(s).find((i) => i.uid === m.at && i.kind === kind);
  if (!it) {
    it = nearestMineItem(s, kind, m);
    m.at = it?.uid;
  }
  return it ? walk(w, standOf(it, m.slot), dt) : true;
}

function walk(w: Worker, p: Spot, dt: number) {
  const m = minerOf(w);
  const dx = p.x - m.x;
  const dy = p.y - m.y;
  const d = Math.hypot(dx, dy);
  const step = WALK_SPEED * walkFactor(w) * dt;
  if (d <= step) {
    m.x = p.x;
    m.y = p.y;
    return true;
  }
  m.x += (dx / d) * step;
  m.y += (dy / d) * step;
  return false;
}

const standing = (s: GameState, id: number) => s.mine.worked[id] === undefined && !s.mine.taken.includes(id);

const ORE_UPGRADE = { copper_ore: 'mining', tin: 'mineTin', coal: 'mineCoal', iron_ore: 'mineIron' } as const;

/** The ores the miners know to find: copper from the start, tin and coal once learned in the tree. Old saves keep what they had (save.ts). */
export function openOres(s: GameState): MineOre[] {
  return MINE_ORES.filter((o) => o === 'copper_ore' || s.upgrades.includes(ORE_UPGRADE[o]));
}

/** The ore a miner is told to dig, or null for «авто» (and when that ore is not open yet). */
export function mineTargetOf(s: GameState, w: Worker): MineOre | null {
  const t = minerOf(w).target;
  return t && openOres(s).includes(t) ? t : null;
}

/** «Авто — чего меньше» (null) or one ore. */
export function setMineTarget(s: GameState, id: number, ore: MineOre | null) {
  const w = s.workers.find((x) => x.id === id);
  if (!w || w.role !== 'miner') return false;
  if (ore !== null && !openOres(s).includes(ore)) return false;
  const m = minerOf(w);
  if (ore === null) delete m.target;
  else m.target = ore;
  return true;
}

/** The face to break next: of the ore the smithy has least of (weighed by use) among the open ones, or only his chosen ore; the nearest free one; null when none is left. */
function nextVein(s: GameState, m: Miner, only: MineOre | null = null) {
  let best: number | null = null;
  let bestScore = Infinity;
  const open = openOres(s);
  for (const v of VEINS) {
    if (!standing(s, v.id) || !open.includes(v.ore) || (only && v.ore !== only)) continue;
    const stock = count(s, v.ore) + (s.mine.cart[v.ore] ?? 0) + (s.mine.rubble[v.ore] ?? 0) * MINE.yield;
    // the ore comes first, the distance only breaks ties
    const score = stock / MINE.weight[v.ore] + Math.hypot(v.x - m.x, v.y - m.y) * 0.01;
    if (score < bestScore) {
      bestScore = score;
      best = v.id;
    }
  }
  return best;
}

const release = (s: GameState, m: Miner) => {
  if (m.vein !== null) s.mine.taken = s.mine.taken.filter((id) => id !== m.vein);
  m.vein = null;
};

/** A miner leaves (fired): the face he held is free again. */
export function dropMiner(s: GameState, w: Worker) {
  if (w.mn) release(s, w.mn);
}

export const MINE_TASKS: MineTask[] = ['dig', 'crush'];
export const mineTasksOf = (w: Worker) => minerOf(w).tasks ?? MINE_TASKS;

/** «Добывать руду» / «Дробить породу»: switch one part of his work on or off. */
export function setMineTask(s: GameState, id: number, task: MineTask, on: boolean) {
  const w = s.workers.find((x) => x.id === id);
  if (!w || w.role !== 'miner' || !MINE_TASKS.includes(task)) return false;
  const now = new Set(mineTasksOf(w));
  if (on) now.add(task);
  else now.delete(task);
  minerOf(w).tasks = MINE_TASKS.filter((x) => now.has(x));
  return true;
}

/** The ore kind with a load of rock waiting at the stone, or null. */
const rubbleOre = (s: GameState) => MINE_ORES.find((o) => (s.mine.rubble[o] ?? 0) > 0) ?? null;

function nextWork(s: GameState, w: Worker, m: Miner): 'crush' | 'dig' | null {
  const tasks = mineTasksOf(w);
  const mn = s.mine;
  if (tasks.includes('crush') && rubbleOre(s) && cartTotal(s) < MINE.cart) return 'crush';
  const held = s.workers.filter((x) => x.role === 'miner' && x.mn?.carry).length;
  const stacked = sum(mn.rubble) + held;
  // ore is made of every load: do not break rock for a full cart, or when the loads pile up
  const room = cartTotal(s) + stacked * MINE.yield < MINE.cart;
  if (tasks.includes('dig') && room && stacked < MINE.buffer && nextVein(s, m, mineTargetOf(s, w)) !== null) return 'dig';
  return null;
}

/** One tick of a miner (called from jobs.ts stepWorker). */
export function stepMiner(s: GameState, w: Worker, dt: number) {
  const m = minerOf(w);
  m.slot = Math.max(0, miners(s.workers).indexOf(w)) % 2;
  m.energy ??= maxEnergy(w);
  const mn = s.mine;
  const tasks = mineTasksOf(w);
  const stay = () => {
    w.state = 'working';
    m.t += dt;
    m.energy = Math.max(0, m.energy! - dt / MINE.tire);
  };
  // 19:00 before he reached the rock: leave the face as it is
  if (s.dayOver && (m.phase === 'toVein' || m.phase === 'dig')) {
    release(s, m);
    m.phase = 'toBed';
  }
  switch (m.phase) {
    case null: {
      const work = s.dayOver || m.energy <= 0 ? null : nextWork(s, w, m);
      if (work === null) m.phase = 'toBed';
      else if (work === 'crush') {
        const ore = rubbleOre(s)!;
        mn.rubble[ore]! -= 1;
        Object.assign(m, { phase: 'toSorter', t: 0, carry: 'rock', ore });
      } else {
        const v = nextVein(s, m, mineTargetOf(s, w))!;
        m.vein = v;
        m.ore = VEIN_BY_ID[v].ore;
        mn.taken.push(v);
        m.phase = 'toVein';
      }
      return;
    }
    case 'toVein': {
      w.state = 'walking';
      if (walk(w, standByVein(VEIN_BY_ID[m.vein!]), dt)) Object.assign(m, { phase: 'dig', t: 0 });
      return;
    }
    case 'dig': {
      stay();
      if (m.t < digTime(w)) return;
      mn.worked[m.vein!] = dayOf(s);
      release(s, m);
      // he carries the rock to the crushing stone himself, or leaves it lying for whoever crushes
      if (tasks.includes('crush')) Object.assign(m, { phase: 'toSorter', t: 0, carry: 'rock' });
      else {
        mn.rubble[m.ore!] = (mn.rubble[m.ore!] ?? 0) + 1;
        Object.assign(m, { phase: null, t: 0, carry: null });
      }
      return;
    }
    case 'toSorter': {
      w.state = 'walking';
      if (walkItem(s, w, 'sorter', dt)) Object.assign(m, { phase: 'crush', t: 0 });
      return;
    }
    case 'crush': {
      stay();
      if (m.t < crushTime(w)) return;
      Object.assign(m, { phase: 'toCart', t: 0, carry: 'ore' });
      return;
    }
    case 'toCart': {
      w.state = 'walking';
      if (!walkItem(s, w, 'cart', dt)) return;
      mn.cart[m.ore!] = (mn.cart[m.ore!] ?? 0) + MINE.yield;
      Object.assign(m, { carry: null, phase: null });
      gainXp(s, w, MINE.xpPerVein);
      return;
    }
    case 'toBed': {
      w.jobId = null;
      if (!walk(w, standOf(mineBedOf(s, w)!), dt)) {
        w.state = 'walking';
        return;
      }
      w.state = 'resting';
      const max = maxEnergy(w);
      if (m.energy < max) m.energy = Math.min(max, m.energy + dt / MINE.sleep);
      if (!s.dayOver && m.energy >= max && nextWork(s, w, m) !== null) m.phase = null;
      return;
    }
  }
}

/** A new day: worked-out faces open again after a while, and the cart's ore goes to the forge's crates (what does not fit stays). */
export function startMineDay(s: GameState) {
  const day = dayOf(s);
  for (const [id, d] of Object.entries(s.mine.worked)) if (day - d >= MINE.regrowDays) delete s.mine.worked[Number(id)];
  const brought: string[] = [];
  const left: string[] = [];
  for (const ore of MINE_ORES) {
    const have = s.mine.cart[ore] ?? 0;
    if (have <= 0) continue;
    const n = Math.min(have, Math.max(0, storageCap(s, ore) - count(s, ore)));
    if (n > 0) {
      add(s, ore, n);
      s.mine.cart[ore] = have - n;
      brought.push(`${ITEMS[ore].name.toLowerCase()} ${n}`);
    }
    if (have - n > 0) left.push(ITEMS[ore].name.toLowerCase());
  }
  if (brought.length) log(s, `Из шахты привезли: ${brought.join(', ')}.${left.length ? ' Не хватило места: ' + left.join(', ') + '.' : ''}`);
  else if (left.length) log(s, 'Руду из шахты некуда сложить: освободите место в ящиках для руды.');
}

const PHASE_TEXT: Record<string, string> = {
  toVein: 'идёт к жиле',
  dig: 'бьёт кайлой жилу',
  toSorter: 'несёт породу к дробильному камню',
  crush: 'дробит породу молотом',
  toCart: 'несёт руду в вагонетку',
};

/** What a miner is doing, in words (worker cards, the mine hint). */
export function minerActivity(s: GameState, w: Worker) {
  const m = minerOf(w);
  if (m.phase && PHASE_TEXT[m.phase]) return PHASE_TEXT[m.phase];
  if (w.state === 'resting') {
    if (s.dayOver) return 'спит на лежанке';
    if ((m.energy ?? 0) < maxEnergy(w)) return 'спит: набирается сил';
    return cartTotal(s) >= MINE.cart ? 'отдыхает: вагонетка полна' : 'отдыхает: для него нет работы';
  }
  return m.phase === 'toBed' ? 'идёт отдыхать' : 'ищет жилу';
}
