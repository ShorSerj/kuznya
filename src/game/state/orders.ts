// Customer orders: taking or turning down offers, handing goods over, and
// putting a taken order to work (its crafts, intermediates included, go to the shared queue).

import { ITEMS, MAX_TAKEN_ORDERS, RECIPES, SHOP, URGENT_TTL, type ItemId } from '../data';
import { emit } from '../events';
import { buy, enqueue, freeStock, pendingOutput } from './actions';
import { canBuy } from './rules';
import { storageCap } from './layout';
import { add, count, log, parseKey, stock } from './inventory';
import type { GameState, Order } from './types';

/** Items in the store good enough for this order. */
export function orderStock(s: GameState, o: Order) {
  const all = stock(s);
  return Object.keys(all)
    .filter((k) => {
      const p = parseKey(k);
      return p.item === o.item && (p.quality ?? 1) >= o.minQuality;
    })
    .reduce((a, k) => a + all[k], 0);
}

export interface OrderPlan {
  /** Crafts put in the queue. */
  queued: number;
  /** Raw materials short (nothing was queued then). */
  missing: Partial<Record<ItemId, number>>;
  /** No storage room for some output (nothing was queued then). */
  noRoom: boolean;
}

/**
 * Queue everything this taken order still needs, in the shared queue so any
 * free smith takes it: the item itself and, before it, the intermediates
 * (ingots and the like) that the store and the queue do not cover.
 * All or nothing: when raw materials are short nothing is queued and the
 * shortfall is returned. Quality is not planned: a craft may come out worse.
 */
export function planOrder(s: GameState, o: Order): OrderPlan {
  const plan: OrderPlan = { queued: 0, missing: {}, noRoom: false };
  const demand = s.orders.filter((x) => x.accepted && x.item === o.item).reduce((a, x) => a + x.qty, 0);
  const deficit = demand - orderStock(s, o) - pendingOutput(s, o.item);
  if (deficit <= 0) return plan;
  const jobs = s.jobs.slice();
  const nextId = s.nextId;
  // once something is short, the rest is planned "on paper" to count the whole shortfall
  let failed = false;
  const paper: Partial<Record<ItemId, number>> = {};
  const avail = (item: ItemId) => freeStock(s, item) + (paper[item] ?? 0);

  const craft = (item: ItemId): boolean => {
    const r = RECIPES.find((x) => x.output === item && s.unlocked.includes(x.id));
    if (!r) return false;
    for (const [it, n] of Object.entries(r.inputs) as [ItemId, number][]) ensure(it, n);
    if (!failed && !enqueue(s, r.id)) {
      failed = true;
      plan.noRoom = true;
    }
    if (failed) {
      // made on paper: its inputs are used up on paper too
      for (const [it, n] of Object.entries(r.inputs) as [ItemId, number][]) paper[it] = (paper[it] ?? 0) - n;
      paper[item] = (paper[item] ?? 0) + r.qty;
    } else plan.queued++;
    return true;
  };
  const ensure = (item: ItemId, n: number) => {
    while (avail(item) < n) {
      if (!craft(item)) {
        failed = true;
        const short = n - Math.max(0, avail(item));
        plan.missing[item] = (plan.missing[item] ?? 0) + short;
        paper[item] = (paper[item] ?? 0) + short;
      }
    }
  };

  const target = freeStock(s, o.item) + deficit;
  while (avail(o.item) < target) if (!craft(o.item)) break;
  if (failed) {
    s.jobs = jobs;
    s.nextId = nextId;
    plan.queued = 0;
  }
  return plan;
}

/**
 * planOrder, and when only raw materials are short, buys them from the merchant and plans again,
 * so a taken order goes to work at once. Buys nothing unless all of it is on sale, paid for and has room.
 */
export function planBuying(s: GameState, o: Order): OrderPlan & { bought: Partial<Record<ItemId, number>> } {
  const plan = planOrder(s, o);
  const short = Object.entries(plan.missing) as [ItemId, number][];
  if (short.length === 0 || plan.noRoom) return { ...plan, bought: {} };
  const cost = short.reduce((a, [it, n]) => a + (SHOP[it] ?? Infinity) * n, 0);
  const fits = short.every(([it, n]) => canBuy(s, it) && count(s, it) + n <= storageCap(s, it));
  if (!fits || cost > s.coins) return { ...plan, bought: {} };
  for (const [it, n] of short) buy(s, it, n);
  log(s, `Для заказа куплено: ${short.map(([it, n]) => `${ITEMS[it].name} ×${n}`).join(', ')} (−${cost} мон.).`);
  return { ...planOrder(s, o), bought: plan.missing };
}

/** Puts a taken order to work and tells the player what came of it. */
export function startOrder(s: GameState, orderId: number) {
  const o = s.orders.find((x) => x.id === orderId);
  if (!o || !o.accepted) return null;
  const plan = planBuying(s, o);
  const short = Object.entries(plan.missing) as [ItemId, number][];
  if (short.length > 0) log(s, `Для заказа не хватает: ${short.map(([it, n]) => `${ITEMS[it].name} ×${n}`).join(', ')}.`);
  else if (plan.noRoom) log(s, 'Для заказа не хватает места: постройте ещё склад или сундук.');
  else if (plan.queued > 0) log(s, `В работу: ${plan.queued} изд. для заказа «${ITEMS[o.item].name}».`);
  return plan;
}

/**
 * Taken orders always go to work by themselves: once a second the clock tries again every
 * order the queue and the chests do not cover yet (buying what is short when there is money),
 * so it starts as soon as it can. Nothing is logged while it still cannot start.
 */
export function keepOrdersGoing(s: GameState, dt: number) {
  if (Math.floor(s.time) === Math.floor(s.time - dt)) return;
  for (const o of s.orders) {
    if (!o.accepted) continue;
    const demand = s.orders.filter((x) => x.accepted && x.item === o.item).reduce((a, x) => a + x.qty, 0);
    if (orderStock(s, o) + pendingOutput(s, o.item) >= demand) continue;
    const plan = planBuying(s, o);
    if (plan.queued > 0) log(s, `В работу: ${plan.queued} изд. для заказа «${ITEMS[o.item].name}».`);
  }
}

/** Takes an offered order: urgent ones start their deadline now, and the smiths set to work on it. */
export function acceptOrder(s: GameState, orderId: number) {
  const o = s.orders.find((x) => x.id === orderId);
  if (!o || o.accepted) return false;
  if (s.orders.filter((x) => x.accepted).length >= MAX_TAKEN_ORDERS) return false;
  o.accepted = true;
  o.expiresAt = o.urgent ? s.time + URGENT_TTL : null;
  log(s, `Заказ принят: ${ITEMS[o.item].name} × ${o.qty}.`);
  startOrder(s, o.id);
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
  if (orderStock(s, o) < o.qty) return false;
  // hand over the worst items that still pass, taken out of the chests
  const all = stock(s);
  const keys = Object.keys(all)
    .filter((k) => {
      const p = parseKey(k);
      return p.item === o.item && (p.quality ?? 1) >= o.minQuality;
    })
    .sort((a, b) => (parseKey(a).quality ?? 0) - (parseKey(b).quality ?? 0));
  let need = o.qty;
  for (const k of keys) {
    const t = Math.min(need, all[k]);
    add(s, k, -t);
    need -= t;
    if (need === 0) break;
  }
  s.coins += o.reward;
  s.knowledge += 1;
  s.orders = s.orders.filter((x) => x !== o);
  log(s, `Заказ выполнен: +${o.reward} монет, +1 идея.`);
  emit({ type: 'coins', amount: o.reward });
  return true;
}
