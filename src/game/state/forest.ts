// The forest: woodcutters fell a tree, drag the log to the sawhorse, saw it into billets, split them
// into firewood on the chopping block and load the cart. At the start of each new day the cart goes
// to the wood storage of the forge (startNextDay). They work all day long beside the forge's smiths
// (one tick runs both); after 19:00 they finish the round and go to the bedroll.

import { DAY_SECONDS, FOREST, STAT_BASE } from '../data';
import { WALK_SPEED } from '../movement';
import { CUT_TREES, TREE_BY_ID, defaultForestItems, standByTree, standOf, type ForestItem, type ForestKind, type Spot } from '../forestMap';
import { add, count, log } from './inventory';
import { gainXp } from './jobs';
import { storageCap } from './layout';
import { moodFactor } from './mood';
import { hitsBonus, staminaBonus } from './traits';
import type { GameState, Lumber, LumberTask, Worker } from './types';
import { lumberjacks, statOf, walkFactor } from './workers';

/** Axe blows he needs for a tree and for a log of firewood: fewer with «Рубка» (the info card shows them). */
export function hitsFor(w: Worker, base: number) {
  return Math.max(2, base - (statOf(w, 'chop') - STAT_BASE) * 2 - hitsBonus(w));
}
export const treeHits = (w: Worker) => hitsFor(w, FOREST.hitsTree);
export const logHits = (w: Worker) => hitsFor(w, FOREST.hitsLog);
/** Seconds he saws a log: a second less for each point of «Распил» above the baseline. */
export const sawSeconds = (w: Worker) => Math.max(2, FOREST.saw - (statOf(w, 'saw') - STAT_BASE));
/** His stamina («оз» on the card): 10 a point, 50 to start with. */
export const maxEnergy = (w: Worker) => Math.max(10, 50 + 20 * statOf(w, 'stamina') + staminaBonus(w));

/** Seconds of each part, his mood counts too. */
const mood = (w: Worker) => moodFactor(w);
export const fellSeconds = (w: Worker) => treeHits(w) * FOREST.hit * mood(w);
export const splitSeconds = (w: Worker) => logHits(w) * FOREST.hit * mood(w);
const sawTime = (w: Worker) => sawSeconds(w) * mood(w);

/** Seconds a full round takes him with nothing in the way, for the info card and the tests. */
export function roundSeconds(w: Worker) {
  return fellSeconds(w) + sawTime(w) + splitSeconds(w);
}

/** Firewood a woodcutter brings in a working day of `seconds` (walking counted as 14 s a round, sleep as the stamina allows; his info card shows it). */
export function woodPerDay(w: Worker, seconds: number) {
  const work = roundSeconds(w) + 14;
  // work seconds per sleep second: stamina lasts maxEnergy*tire, sleeping it back takes maxEnergy*sleep
  const awake = (FOREST.tire / (FOREST.tire + FOREST.sleep));
  return Math.floor((seconds * awake) / work) * FOREST.yield;
}

export const dayOf = (s: GameState) => Math.floor(s.time / DAY_SECONDS);

/** The tree still stands (not felled). */
const standing = (s: GameState, id: number) => s.forest.felled[id] === undefined;

/** Old saves and fresh hires: a woodcutter with no place in the forest yet starts at the bedroll. */
export function lumberOf(w: Worker): Lumber {
  return (w.lj ??= { ...standOf(defaultForestItems()[1]), phase: null, t: 0, tree: null, carry: null, slot: 0 });
}

/** What stands on the clearing (old saves: the starting four). */
export const itemsOf = (s: GameState) => (s.forest.items ??= defaultForestItems());

/** The nearest piece of a kind to a point, or undefined (the last of the working kinds cannot be taken down, forestBuild.ts). */
export function nearestItem(s: GameState, kind: ForestKind, from: Spot): ForestItem | undefined {
  let best: ForestItem | undefined;
  let bestD = Infinity;
  for (const it of itemsOf(s)) {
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

/** His bedroll: the first for the first woodcutter, the second for the second; with too few they share. */
export function bedOf(s: GameState, w: Worker) {
  const beds = itemsOf(s).filter((i) => i.kind === 'bedroll').sort((a, b) => b.uid - a.uid);
  return beds[Math.max(0, lumberjacks(s.workers).indexOf(w)) % Math.max(1, beds.length)];
}

/** Walk to the piece he works at (the nearest of its kind, kept while he stays on that task); true on arrival. */
function walkItem(s: GameState, w: Worker, kind: ForestKind, dt: number) {
  const l = lumberOf(w);
  let it = itemsOf(s).find((i) => i.uid === l.at && i.kind === kind);
  if (!it) {
    it = nearestItem(s, kind, l);
    l.at = it?.uid;
  }
  return it ? walk(w, standOf(it, l.slot), dt) : true;
}

/** Walk to p at his pace; true on arrival. */
function walk(w: Worker, p: Spot, dt: number) {
  const l = lumberOf(w);
  const dx = p.x - l.x;
  const dy = p.y - l.y;
  const d = Math.hypot(dx, dy);
  const step = WALK_SPEED * walkFactor(w) * dt;
  if (d <= step) {
    l.x = p.x;
    l.y = p.y;
    return true;
  }
  l.x += (dx / d) * step;
  l.y += (dy / d) * step;
  return false;
}

/** The nearest tree nobody has taken, or null (all felled: they grow back in a day or two). */
function nearestTree(s: GameState, l: Lumber) {
  let best: number | null = null;
  let bestD = Infinity;
  for (const t of CUT_TREES) {
    if (!standing(s, t.id) || s.forest.taken.includes(t.id)) continue;
    const d = Math.hypot(t.x - l.x, t.y - l.y);
    if (d < bestD) {
      bestD = d;
      best = t.id;
    }
  }
  return best;
}

const release = (s: GameState, l: Lumber) => {
  if (l.tree !== null) s.forest.taken = s.forest.taken.filter((id) => id !== l.tree);
  l.tree = null;
};

/** A woodcutter leaves (fired): the tree he held is free again. */
export function dropLumber(s: GameState, w: Worker) {
  if (w.lj) release(s, w.lj);
}

export const ALL_TASKS: LumberTask[] = ['fell', 'saw', 'split'];
export const tasksOf = (w: Worker) => lumberOf(w).tasks ?? ALL_TASKS;

/** «Рубить деревья» / «Пилить брёвна» / «Рубить древесину»: switch one part of his work on or off. */
export function setLumberTask(s: GameState, id: number, task: LumberTask, on: boolean) {
  const w = s.workers.find((x) => x.id === id);
  if (!w || w.role !== 'lumberjack' || !ALL_TASKS.includes(task)) return false;
  const now = new Set(tasksOf(w));
  if (on) now.add(task);
  else now.delete(task);
  lumberOf(w).tasks = ALL_TASKS.filter((x) => now.has(x));
  return true;
}

/** The next part of work he can start, or null when there is none for him now (nothing to do, cart full, tired). */
function nextWork(s: GameState, w: Worker, l: Lumber): 'split' | 'saw' | 'fell' | null {
  const tasks = tasksOf(w);
  const f = s.forest;
  // downstream first: firewood to the cart, then the saw, then a new tree
  if (tasks.includes('split') && (f.billets ?? 0) > 0 && f.cart < FOREST.cart) return 'split';
  if (tasks.includes('saw') && (f.logs ?? 0) > 0) return 'saw';
  const stacked = (f.logs ?? 0) + (f.billets ?? 0) + s.workers.filter((x) => x.role === 'lumberjack' && x.lj?.carry).length;
  // a felled tree is firewood in the end: do not fell for a full cart, or when the piles are high
  const room = f.cart + stacked * FOREST.yield < FOREST.cart;
  if (tasks.includes('fell') && room && stacked < FOREST.buffer && nearestTree(s, l) !== null) return 'fell';
  return null;
}

/** One tick of a woodcutter (called from jobs.ts stepWorker). */
export function stepLumberjack(s: GameState, w: Worker, dt: number) {
  const l = lumberOf(w);
  l.slot = Math.max(0, lumberjacks(s.workers).indexOf(w)) % 2;
  l.energy ??= maxEnergy(w);
  const f = s.forest;
  f.logs ??= 0;
  f.billets ??= 0;
  const tasks = tasksOf(w);
  const stay = () => {
    w.state = 'working';
    l.t += dt;
    l.energy = Math.max(0, l.energy! - dt / FOREST.tire);
  };
  // 19:00 before he felled the tree: leave it standing
  if (s.dayOver && (l.phase === 'toTree' || l.phase === 'fell')) {
    release(s, l);
    l.phase = 'toBed';
  }
  switch (l.phase) {
    case null: {
      const work = s.dayOver || l.energy <= 0 ? null : nextWork(s, w, l);
      if (work === null) {
        l.phase = 'toBed';
      } else if (work === 'split') {
        f.billets!--;
        Object.assign(l, { phase: 'toBlock', t: 0, carry: 'billets' });
      } else if (work === 'saw') {
        f.logs!--;
        Object.assign(l, { phase: 'toSaw', t: 0, carry: 'log' });
      } else {
        const t = nearestTree(s, l)!;
        l.tree = t;
        f.taken.push(t);
        l.phase = 'toTree';
      }
      return;
    }
    case 'toTree': {
      w.state = 'walking';
      if (walk(w, standByTree(TREE_BY_ID[l.tree!]), dt)) Object.assign(l, { phase: 'fell', t: 0 });
      return;
    }
    case 'fell': {
      stay();
      if (l.t < fellSeconds(w)) return;
      f.felled[l.tree!] = dayOf(s);
      release(s, l);
      // he drags the log to the sawhorse himself, or leaves it lying for whoever saws
      if (tasks.includes('saw')) Object.assign(l, { phase: 'toSaw', t: 0, carry: 'log' });
      else {
        f.logs!++;
        Object.assign(l, { phase: null, t: 0, carry: null });
      }
      return;
    }
    case 'toSaw': {
      w.state = 'walking';
      if (walkItem(s, w, 'sawhorse', dt)) Object.assign(l, { phase: 'saw', t: 0 });
      return;
    }
    case 'saw': {
      stay();
      if (l.t < sawTime(w)) return;
      if (tasks.includes('split')) Object.assign(l, { phase: 'toBlock', t: 0, carry: 'billets' });
      else {
        f.billets!++;
        Object.assign(l, { phase: null, t: 0, carry: null });
      }
      return;
    }
    case 'toBlock': {
      w.state = 'walking';
      if (walkItem(s, w, 'block', dt)) Object.assign(l, { phase: 'split', t: 0 });
      return;
    }
    case 'split': {
      stay();
      if (l.t < splitSeconds(w)) return;
      Object.assign(l, { phase: 'toCart', t: 0, carry: 'firewood' });
      return;
    }
    case 'toCart': {
      w.state = 'walking';
      if (!walkItem(s, w, 'cart', dt)) return;
      f.cart += FOREST.yield;
      l.carry = null;
      l.phase = null;
      gainXp(s, w, FOREST.xpPerTree);
      return;
    }
    case 'toBed': {
      w.jobId = null;
      if (!walk(w, standOf(bedOf(s, w)!), dt)) {
        w.state = 'walking';
        return;
      }
      w.state = 'resting';
      // sleeping gives stamina back; he gets up rested (or when the day is over he sleeps on) and when there is work
      const max = maxEnergy(w);
      if (l.energy < max) l.energy = Math.min(max, l.energy + dt / FOREST.sleep);
      if (!s.dayOver && l.energy >= max && nextWork(s, w, l) !== null) l.phase = null;
      return;
    }
  }
}

/** A new day: the cart's firewood goes to the forge's wood storage (what does not fit stays), felled trees grow back. */
export function startForestDay(s: GameState) {
  const day = dayOf(s);
  for (const [id, d] of Object.entries(s.forest.felled)) if (day - d >= FOREST.regrowDays) delete s.forest.felled[Number(id)];
  const n = Math.min(s.forest.cart, Math.max(0, storageCap(s, 'wood') - count(s, 'wood')));
  if (s.forest.cart > 0 && n === 0) log(s, 'Дрова из леса некуда сложить: освободите место в хранилище дерева.');
  if (n <= 0) return;
  add(s, 'wood', n);
  s.forest.cart -= n;
  log(s, `Из леса привезли дрова: ${n} шт.${s.forest.cart > 0 ? ` В телеге осталось ${s.forest.cart}: нет места.` : ''}`);
}

const PHASE_TEXT: Record<string, string> = {
  toTree: 'идёт к дереву',
  fell: 'валит дерево',
  toSaw: 'тащит бревно к козлам',
  saw: 'пилит бревно на козлах',
  toBlock: 'несёт чурки к колоде',
  split: 'колет дрова на колоде',
  toCart: 'несёт дрова в телегу',
};

/** What a woodcutter is doing, in words (worker cards, the forest hint). */
export function lumberActivity(s: GameState, w: Worker) {
  const l = lumberOf(w);
  if (l.phase && PHASE_TEXT[l.phase]) return PHASE_TEXT[l.phase];
  if (w.state === 'resting') {
    if (s.dayOver) return 'спит на лежанке';
    if ((l.energy ?? 0) < maxEnergy(w)) return 'спит: набирается сил';
    return s.forest.cart >= FOREST.cart ? 'отдыхает: телега полна' : 'отдыхает: для него нет работы';
  }
  return l.phase === 'toBed' ? 'идёт отдыхать' : 'ищет дерево';
}
