// Customer orders: taking or turning down offers, putting a taken order to work (its crafts,
// intermediates included, go to the shared queue), and handing pieces over as they are made.
// A craft queued for an order carries its orderId: the finished piece goes to that very order,
// never to another one that happens to want the same item. The order completes by itself.

import { ITEMS, MAX_TAKEN_ORDERS, QUALITY_NAMES, RECIPES, RECIPE_BY_ID, URGENT_TTL, type ItemId } from '../data';
import { emit } from '../events';
import { enqueue, freeStock, hasStations } from './actions';
import { canMeetQuality } from './blueprints';
import { add, log, parseKey, stock } from './inventory';
import { goalOrder } from './tree';
import { handOverAtShowcase, hasWindow, orderOnWay } from './showcase';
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

/** Pieces still to hand over. */
export function orderLeft(o: Order) {
  return o.qty - (o.delivered ?? 0);
}

/** Pieces of this order the queue is making (crafts tagged with it). */
export function orderComing(s: GameState, o: Order) {
  return s.jobs.filter((j) => j.orderId === o.id).reduce((a, j) => a + RECIPE_BY_ID[j.recipeId].qty, 0);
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
  // pieces in the chests and in someone's arms are on their way to the window for this customer
  const deficit = orderLeft(o) - orderComing(s, o) - orderOnWay(s, o);
  if (deficit <= 0) return plan;
  const jobs = s.jobs.slice();
  const nextId = s.nextId;
  // once something is short, the rest is planned "on paper" to count the whole shortfall
  let failed = false;
  const paper: Partial<Record<ItemId, number>> = {};
  const avail = (item: ItemId) => freeStock(s, item) + (paper[item] ?? 0);

  // a known recipe the workshop has the equipment for (no smelter: the ingots are bought)
  const recipeFor = (item: ItemId) => RECIPES.find((x) => x.output === item && s.unlocked.includes(x.id) && hasStations(s, x));
  const craft = (item: ItemId): boolean => {
    const r = recipeFor(item);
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

  // the order's own pieces: each final craft is tagged, so its piece goes to this order
  for (let made = 0; made < deficit; ) {
    const before = s.jobs.length;
    if (!craft(o.item)) break;
    if (s.jobs.length > before) s.jobs[s.jobs.length - 1].orderId = o.id;
    made += recipeFor(o.item)!.qty;
  }
  // every job queued here, ingots included, is work for this order
  if (!failed) for (const j of s.jobs.slice(jobs.length)) j.forOrder = o.id;
  if (failed) {
    s.jobs = jobs;
    s.nextId = nextId;
    plan.queued = 0;
  }
  return plan;
}

/** Puts a taken order to work and tells the player what came of it. */
export function startOrder(s: GameState, orderId: number) {
  const o = s.orders.find((x) => x.id === orderId);
  if (!o || !o.accepted) return null;
  // pieces lying at the pickup window go at once; those in the chests are carried there (showcase.ts)
  if (hasWindow(s)) handOverAtShowcase(s);
  else handOverStock(s, o, false);
  if (!s.orders.includes(o)) return { queued: 0, missing: {}, noRoom: false };
  const plan = planOrder(s, o);
  const short = Object.entries(plan.missing) as [ItemId, number][];
  if (short.length > 0) log(s, `Для заказа не хватает: ${short.map(([it, n]) => `${ITEMS[it].name} ×${n}`).join(', ')}.`);
  else if (plan.noRoom) log(s, 'Для заказа не хватает места: постройте ещё склад или сундук.');
  else if (plan.queued > 0) log(s, `В работу: ${plan.queued} изд. для заказа «${ITEMS[o.item].name}».`);
  return plan;
}

/** Takes an offered order: urgent ones start their deadline now, and the smiths set to work on it. */
export function acceptOrder(s: GameState, orderId: number) {
  const o = s.orders.find((x) => x.id === orderId);
  if (!o || o.accepted) return false;
  if (s.orders.filter((x) => x.accepted).length >= MAX_TAKEN_ORDERS) return false;
  // the blueprint decides the quality: an order for better than it gives cannot be taken
  if (!canMeetQuality(s, o)) {
    log(s, `Заказ «${ITEMS[o.item].name}» не взять: нужен чертёж с качеством «${QUALITY_NAMES[o.minQuality].toLowerCase()}». Улучшите чертёж в «Чертежах».`);
    return false;
  }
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

/** Gives the customer his money (and ideas, if the order pays them), and he leaves. */
function completeOrder(s: GameState, o: Order) {
  s.coins += o.reward;
  const ideas = o.ideas ?? 0;
  s.knowledge += ideas;
  s.orders = s.orders.filter((x) => x !== o);
  log(s, `Заказ выполнен: ${ITEMS[o.item].name} × ${o.qty}, +${o.reward} монет${ideas > 0 ? `, +${ideas} ${ideas === 1 ? 'идея' : 'идей'}` : ''}.`);
  emit({ type: 'coins', amount: o.reward });
  goalOrder(s);
}

/**
 * Hands over pieces from the chests, worst quality that still passes first.
 * all: only when the chests hold everything still needed (else nothing is taken).
 */
function handOverStock(s: GameState, o: Order, all: boolean) {
  const left = orderLeft(o);
  if (left <= 0 || (all && orderStock(s, o) < left)) return false;
  const st = stock(s);
  const keys = Object.keys(st)
    .filter((k) => {
      const p = parseKey(k);
      return p.item === o.item && (p.quality ?? 1) >= o.minQuality;
    })
    .sort((a, b) => (parseKey(a).quality ?? 0) - (parseKey(b).quality ?? 0));
  let need = left;
  for (const k of keys) {
    const t = Math.min(need, st[k]);
    add(s, k, -t);
    need -= t;
    if (need === 0) break;
  }
  if (need === left) return false;
  o.delivered = (o.delivered ?? 0) + left - need;
  if (orderLeft(o) <= 0) completeOrder(s, o);
  return true;
}

/** Hands a taken order over from the chests, if they hold all it still needs. */
export function fulfill(s: GameState, orderId: number) {
  const o = s.orders.find((x) => x.id === orderId);
  if (!o || !o.accepted) return false;
  return handOverStock(s, o, true);
}

/**
 * A smith finished a piece made for an order: it goes straight to that customer.
 * False when it cannot (the order is gone or full, or the piece came out too poor): it goes to a chest then.
 */
export function deliverPiece(s: GameState, orderId: number, quality: number, n: number) {
  const o = s.orders.find((x) => x.id === orderId && x.accepted);
  if (!o || quality < o.minQuality || orderLeft(o) <= 0) return false;
  o.delivered = Math.min(o.qty, (o.delivered ?? 0) + n);
  if (orderLeft(o) <= 0) completeOrder(s, o);
  return true;
}
