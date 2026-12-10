// The forest: woodcutters fell a tree, drag the log to the sawhorse, saw it into billets, split them
// into firewood on the chopping block and load the cart. At the start of each new day the cart goes
// to the wood storage of the forge (startNextDay). They work all day long beside the forge's smiths
// (one tick runs both); after 19:00 they finish the round and go to the bedroll.

import { DAY_SECONDS, FOREST, STAT_BASE } from '../data';
import { WALK_SPEED } from '../movement';
import { CUT_TREES, FOREST_SPOTS, TREE_BY_ID, standAt, standByTree, type Spot } from '../forestMap';
import { add, count, log } from './inventory';
import { gainXp } from './jobs';
import { storageCap } from './layout';
import { moodFactor } from './mood';
import type { GameState, Lumber, Worker } from './types';
import { lumberjacks, statOf, walkFactor } from './workers';

/** Time multiplier of his chopping: −8% a point of «Рубка» above the baseline, his mood counts too. */
export function chopFactor(w: Worker) {
  return (1 - (statOf(w, 'chop') - STAT_BASE) * 0.08) * moodFactor(w);
}

/** Seconds a full round takes him with nothing in the way, for the info card and the tests. */
export function roundSeconds(w: Worker) {
  return (FOREST.fell + FOREST.saw + FOREST.split) * chopFactor(w);
}

/** Firewood a woodcutter brings in a working day of `seconds` (walking counted as 14 s a round; his info card shows it). */
export function woodPerDay(w: Worker, seconds: number) {
  return Math.floor(seconds / (roundSeconds(w) + 14)) * FOREST.yield;
}

export const dayOf = (s: GameState) => Math.floor(s.time / DAY_SECONDS);

/** The tree still stands (not felled). */
const standing = (s: GameState, id: number) => s.forest.felled[id] === undefined;

/** Old saves and fresh hires: a woodcutter with no place in the forest yet starts at the bedroll. */
export function lumberOf(w: Worker): Lumber {
  return (w.lj ??= { ...FOREST_SPOTS.bedroll, phase: null, t: 0, tree: null, carry: null, slot: 0 });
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

/** One tick of a woodcutter (called from jobs.ts stepWorker). */
export function stepLumberjack(s: GameState, w: Worker, dt: number) {
  const l = lumberOf(w);
  l.slot = Math.max(0, lumberjacks(s.workers).indexOf(w)) % 2;
  const cf = chopFactor(w);
  const stay = () => {
    w.state = 'working';
    l.t += dt;
  };
  // 19:00 before he felled the tree: leave it standing
  if (s.dayOver && (l.phase === 'toTree' || l.phase === 'fell')) {
    release(s, l);
    l.phase = 'toBed';
  }
  switch (l.phase) {
    case null: {
      if (s.dayOver || s.forest.cart >= FOREST.cart) {
        l.phase = 'toBed';
        return;
      }
      const t = nearestTree(s, l);
      if (t === null) {
        l.phase = 'toBed';
        return;
      }
      l.tree = t;
      s.forest.taken.push(t);
      l.phase = 'toTree';
      return;
    }
    case 'toTree': {
      w.state = 'walking';
      if (walk(w, standByTree(TREE_BY_ID[l.tree!]), dt)) Object.assign(l, { phase: 'fell', t: 0 });
      return;
    }
    case 'fell': {
      stay();
      if (l.t < FOREST.fell * cf) return;
      s.forest.felled[l.tree!] = dayOf(s);
      release(s, l);
      Object.assign(l, { phase: 'toSaw', t: 0, carry: 'log' });
      return;
    }
    case 'toSaw': {
      w.state = 'walking';
      if (walk(w, standAt('sawhorse', l.slot), dt)) Object.assign(l, { phase: 'saw', t: 0 });
      return;
    }
    case 'saw': {
      stay();
      if (l.t < FOREST.saw * cf) return;
      Object.assign(l, { phase: 'toBlock', t: 0, carry: 'billets' });
      return;
    }
    case 'toBlock': {
      w.state = 'walking';
      if (walk(w, standAt('block', l.slot), dt)) Object.assign(l, { phase: 'split', t: 0 });
      return;
    }
    case 'split': {
      stay();
      if (l.t < FOREST.split * cf) return;
      Object.assign(l, { phase: 'toCart', t: 0, carry: 'firewood' });
      return;
    }
    case 'toCart': {
      w.state = 'walking';
      if (!walk(w, standAt('cart', l.slot), dt)) return;
      s.forest.cart += FOREST.yield;
      l.carry = null;
      l.phase = null;
      gainXp(s, w, FOREST.xpPerTree);
      return;
    }
    case 'toBed': {
      w.jobId = null;
      if (!walk(w, standAt('bedroll', l.slot), dt)) {
        w.state = 'walking';
        return;
      }
      w.state = 'resting';
      // wakes when a new day starts, or when there is room in the cart again
      if (!s.dayOver && s.forest.cart < FOREST.cart && nearestTree(s, l) !== null) l.phase = null;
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
  if (w.state === 'resting') return s.dayOver ? 'спит на лежанке' : s.forest.cart >= FOREST.cart ? 'отдыхает: телега полна' : 'отдыхает: деревья кончились';
  return l.phase === 'toBed' ? 'идёт отдыхать' : 'ищет дерево';
}
