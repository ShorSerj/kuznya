// «Окно выдачи» (Ser, 2026-12-10): the window in the right wall where traders get their orders; every
// smithy has it from the start. Without helpers a smith carries an order's finished piece to it himself.
// With a helper on «Переноска изделий», smiths put every piece in a chest (chests are for keeping things a
// while) and the helpers carry what taken orders wait for from the chests to the window. Pieces that lie
// in the chests when an order is taken are carried there too: by the helpers, or else by a free smith.
// A save without the window (it could not fit) hands orders over straight from the smith and the chests.

import { CHEST_CAP } from '../data';
import { chestCount, chests, parseKey, putInChest } from './inventory';
import { gainXp, nearest } from './jobs';
import { standSpot } from './layout';
import { deliverPiece, orderLeft } from './orders';
import type { GameState, Order, Station, Worker } from './types';
import { bagSize, isHelper } from './workers';
import { reach } from './helpers';

export const showcases = (s: GameState) => s.stations.filter((st) => st.kind === 'showcase');

/** The smithy has its pickup window: orders are handed over there. */
export const hasWindow = (s: GameState) => showcases(s).length > 0;

/** Helpers carry the pieces to the window: smiths put them in the chests. */
export function viaShowcase(s: GameState) {
  return hasWindow(s) && s.workers.some((w) => w.role === 'helper' && (w.chores ?? ['items']).includes('items'));
}

/** Does this order still take a piece of this quality (a smith carries it to the window then)? */
export function orderTakes(s: GameState, orderId: number | null | undefined, quality: number) {
  const o = s.orders.find((x) => x.id === orderId && x.accepted);
  return !!o && quality >= o.minQuality && orderLeft(o) > 0;
}

const fits = (o: Order, key: string) => {
  const p = parseKey(key);
  return p.item === o.item && (p.quality ?? 1) >= o.minQuality;
};

const taken = (s: GameState) => s.orders.filter((o) => o.accepted && orderLeft(o) > 0).sort((a, b) => a.id - b.id);

/** Pieces in a bag or on a station, by key. */
function piecesIn(recs: (Record<string, number> | undefined)[]) {
  const all: Record<string, number> = {};
  for (const r of recs) for (const [k, n] of Object.entries(r ?? {})) all[k] = (all[k] ?? 0) + n;
  return all;
}

/** Hand pieces to the orders that take them, earliest order first; returns what is left. */
function handOver(s: GameState, pieces: Record<string, number>) {
  const left = { ...pieces };
  // worst passing quality first, so the better pieces stay for pickier customers
  const keys = Object.keys(left).sort((a, b) => (parseKey(a).quality ?? 0) - (parseKey(b).quality ?? 0));
  for (const o of taken(s)) {
    for (const k of keys) {
      while (left[k] > 0 && fits(o, k) && orderLeft(o) > 0 && deliverPiece(s, o.id, parseKey(k).quality ?? 1, 1)) left[k] -= 1;
    }
  }
  for (const k of keys) if (left[k] <= 0) delete left[k];
  return left;
}

/** Pieces already lying on a showcase go to the orders that want them (an order was just taken). */
export function handOverAtShowcase(s: GameState) {
  for (const st of showcases(s)) {
    const left = handOver(s, st.goods ?? {});
    st.goods = left;
  }
}

/**
 * Pieces of the chests (and helpers' bags, and the showcases) counted toward this order, earlier
 * orders of the same item served first: the queue does not make again what is on its way.
 */
export function orderOnWay(s: GameState, o: Order) {
  if (!hasWindow(s)) return 0;
  const pool = piecesIn([...chests(s), ...showcases(s)].map((st) => st.goods).concat(s.workers.map((w) => (w.task?.kind === 'items' ? w.load : undefined))));
  let avail = Object.entries(pool).filter(([k]) => fits(o, k)).reduce((a, [, n]) => a + n, 0);
  for (const e of taken(s)) {
    if (e.id === o.id) break;
    if (e.item === o.item) avail -= orderLeft(e);
  }
  return Math.max(0, Math.min(orderLeft(o), avail));
}

/** How many pieces of each key in the chests the orders still wait for (minus what helpers carry already). */
function wanted(s: GameState) {
  const inBags = piecesIn(s.workers.map((w) => (w.task?.kind === 'items' ? w.load : undefined)));
  const want: { o: Order; n: number }[] = taken(s).map((o) => ({ o, n: orderLeft(o) }));
  // pieces on the way are already promised
  for (const [k, n0] of Object.entries(inBags)) {
    let n = n0;
    for (const e of want) {
      const t = Math.min(n, fits(e.o, k) ? e.n : 0);
      e.n -= t;
      n -= t;
    }
  }
  return want.filter((e) => e.n > 0);
}

/** The nearest chest holding a piece some order waits for, or undefined. */
export function chestToEmpty(s: GameState, w: Worker) {
  const want = wanted(s);
  if (!want.length) return undefined;
  return nearest(w, chests(s).filter((st) => Object.keys(st.goods ?? {}).some((k) => want.some((e) => fits(e.o, k)))));
}

const units = (load: Record<string, number> | undefined) => Object.values(load ?? {}).reduce((a, n) => a + n, 0);

/** «Переноска изделий»: a chest -> the showcase, a bagful of what the orders wait for. */
export function carryToShowcase(s: GameState, w: Worker, uid: number, dt: number) {
  w.load ??= {};
  if (units(w.load) === 0) {
    const st = s.stations.find((x) => x.uid === uid && x.kind === 'chest');
    const want = wanted(s);
    if (!st || s.dayOver || !hasWindow(s) || !want.length) {
      w.task = null;
      return false;
    }
    if (!reach(s, w, standSpot(st), dt)) {
      w.state = 'walking';
      return true;
    }
    // a smith takes in his arms all the orders want from this chest
    let room = isHelper(w) ? bagSize(w) : CHEST_CAP;
    const keys = Object.keys(st.goods ?? {}).sort((a, b) => (parseKey(a).quality ?? 0) - (parseKey(b).quality ?? 0));
    for (const e of want) {
      for (const k of keys) {
        const t = Math.min(room, e.n, fits(e.o, k) ? st.goods![k] ?? 0 : 0);
        if (t <= 0) continue;
        putInChest(st, k, -t);
        w.load[k] = (w.load[k] ?? 0) + t;
        room -= t;
        e.n -= t;
      }
    }
    if (units(w.load) === 0) w.task = null;
    w.state = 'walking';
    return true;
  }
  const n = units(w.load);
  const shop = nearest(w, showcases(s));
  if (!shop) return backToChest(s, w, n, dt);
  if (!reach(s, w, standSpot(shop), dt)) {
    w.state = 'walking';
    return true;
  }
  // the customers take theirs; a piece no order wants any more waits on the showcase
  const left = handOver(s, w.load);
  for (const [k, t] of Object.entries(left)) putInChest(shop, k, t);
  w.load = {};
  if (isHelper(w)) gainXp(s, w, n);
  w.task = null;
  w.state = 'idle';
  return true;
}

/**
 * Without helpers to carry, a smith with no job carries pieces the orders wait for from the chests to the
 * window (taken while they lay there). True while he is at it.
 */
export function smithCarry(s: GameState, w: Worker, dt: number) {
  if (!w.task && !s.dayOver && hasWindow(s) && !viaShowcase(s)) {
    const st = chestToEmpty(s, w);
    if (st) {
      w.task = { kind: 'items', uid: st.uid };
      w.seat = null;
      w.idleAt = null;
    }
  }
  if (w.task?.kind !== 'items') return false;
  return carryToShowcase(s, w, w.task.uid, dt);
}

/** A smith brought a piece to the window: its order takes it, or another one; else it waits there. */
export function leaveAtWindow(s: GameState, st: Station, orderId: number | null | undefined, key: string, n: number) {
  const q = parseKey(key).quality ?? 1;
  if (orderId != null && deliverPiece(s, orderId, q, n)) return true;
  const left = handOver(s, { [key]: n });
  for (const [k, t] of Object.entries(left)) putInChest(st, k, t);
  return Object.keys(left).length === 0;
}

/** The showcase was taken down while he carried to it: the pieces go back to a chest. */
function backToChest(s: GameState, w: Worker, n: number, dt: number) {
  const box = chests(s);
  const chest: Station | undefined = nearest(w, box.filter((c) => chestCount(c) + n <= CHEST_CAP)) ?? nearest(w, box);
  if (!chest) {
    w.task = null;
    return false;
  }
  if (!reach(s, w, standSpot(chest), dt)) {
    w.state = 'walking';
    return true;
  }
  for (const [k, t] of Object.entries(w.load ?? {})) putInChest(chest, k, t);
  w.load = {};
  w.task = null;
  w.state = 'idle';
  return true;
}
