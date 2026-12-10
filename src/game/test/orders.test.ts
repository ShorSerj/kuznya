import { describe, expect, it } from 'vitest';
import { ITEMS, RECIPES, orderQtyRange } from '../data';
import { ITEM_ICONS, customerOf } from '../../ui/orderArt';
import { standSpot, moveStation, removeStation, acceptOrder, startOrder, enqueue, stock, orderComing, deliverPiece, tick, type GameState } from '../state';
import { noWindow, newGame, run, runUntil } from './setup';

describe('orders window art', () => {
  it('every item an order can ask for has a picture and customer words', () => {
    for (const r of RECIPES) {
      if (r.output === null) continue;
      expect(ITEM_ICONS[r.output], r.output).toBeDefined();
      for (const it of Object.keys(r.inputs)) expect(ITEM_ICONS[it as keyof typeof ITEM_ICONS], it).toBeDefined();
      // the same order always shows the same customer
      expect(customerOf(7, r.output)).toEqual(customerOf(7, r.output));
    }
  });
});

describe('orders complete by themselves', () => {
  const take = (s: GameState, id: number, qty: number, minQuality: 1 | 2 = 1) => {
    s.orders.push({ id, item: 'horseshoe', qty, minQuality, reward: 50, urgent: false, accepted: false, expiresAt: 99, delivered: 0 });
    acceptOrder(s, id);
    return s.orders.find((o) => o.id === id)!;
  };

  it('each piece goes to the order it was made for, not to another that wants the same', () => {
    const s = newGame();
    s.mastery.horseshoe = 5;
    s.inv.copper_ingot = 5;
    const a = take(s, 70, 3);
    const b = take(s, 71, 2);
    expect(orderComing(s, a)).toBe(3);
    expect(orderComing(s, b)).toBe(2);
    // B's crafts first in the queue: its pieces must not complete A, though A came first
    s.jobs = [...s.jobs.filter((j) => j.orderId === b.id), ...s.jobs.filter((j) => j.orderId === a.id)];
    const coins = s.coins;
    expect(runUntil(s, () => !s.orders.includes(b), 120)).toBe(true);
    expect(s.orders).toContain(a);
    expect(a.delivered).toBe(0);
    expect(s.coins).toBe(coins + 50);
    expect(runUntil(s, () => !s.orders.includes(a), 180)).toBe(true);
    expect(s.coins).toBe(coins + 100);
    // nothing went into the chests on the way
    expect(Object.keys(stock(s)).some((k) => k.startsWith('horseshoe@'))).toBe(false);
  });

  it('pieces already in the chests are handed over when the order is taken (no pickup window)', () => {
    const s = noWindow(newGame());
    s.inv['horseshoe@1'] = 1;
    s.inv.copper_ingot = 0;
    const o = take(s, 72, 1);
    expect(s.orders).not.toContain(o);
    expect(stock(s)['horseshoe@1'] ?? 0).toBe(0);
  });

  it('with the pickup window, a free smith carries pieces from the chests to it', () => {
    const s = newGame();
    const chest = s.stations.find((x) => x.kind === 'chest')!;
    chest.goods = { 'horseshoe@1': 1 };
    s.inv.copper_ingot = 0;
    const o = take(s, 74, 1);
    // not handed over from the chest at once, and nothing new is queued: it is on its way
    expect(s.orders).toContain(o);
    expect(s.jobs.length).toBe(0);
    expect(runUntil(s, () => !s.orders.includes(o))).toBe(true);
    expect(chest.goods).toEqual({});
    expect(s.workers[0].task ?? null).toBe(null);
  });

  it('without helpers the smith carries an order piece to the pickup window himself', () => {
    const s = newGame();
    s.mastery.nails = 5;
    s.inv.copper_ingot = 3;
    const win = s.stations.find((x) => x.kind === 'showcase')!;
    const chest = s.stations.find((x) => x.kind === 'chest')!;
    s.orders.push({ id: 75, item: 'nails', qty: 1, minQuality: 0, reward: 10, urgent: false, accepted: true, expiresAt: null, delivered: 0 });
    startOrder(s, 75);
    const smith = s.workers[0];
    let atWindow = false;
    const done = runUntil(s, () => {
      const p = standSpot(win);
      if (Math.hypot(smith.x - p.x, smith.y - p.y) < 0.6) atWindow = true;
      return !s.orders.some((o) => o.id === 75);
    });
    expect(done).toBe(true);
    expect(atWindow).toBe(true);
    expect(chest.goods ?? {}).toEqual({});
  });

  it('the pickup window is in the right wall from the start, moves only along outer walls, is never taken down', () => {
    const s = newGame();
    const win = s.stations.filter((x) => x.kind === 'showcase');
    expect(win).toHaveLength(1);
    expect(win[0].x).toBe(15);
    expect(win[0].rot).toBe(1);
    expect(removeStation(s, win[0].uid)).toBe(false);
    expect(moveStation(s, win[0].uid, 12, 4)).toBe(false); // off the wall
    expect(moveStation(s, win[0].uid, 15, 4, 0)).toBe(false); // turned away from the wall
    expect(moveStation(s, win[0].uid, 15, 4)).toBe(true); // down the same wall
  });

  it('an order for better quality than the blueprint gives cannot be taken, until the blueprint is improved', () => {
    const s = newGame();
    s.inv.copper_ingot = 3;
    s.orders.push({ id: 78, item: 'horseshoe', qty: 1, minQuality: 2, reward: 50, urgent: false, accepted: false, expiresAt: 99, delivered: 0 });
    expect(acceptOrder(s, 78)).toBe(false);
    expect(s.orders[0].accepted).toBe(false);
    s.blueprintLevel.horseshoe = 1;
    expect(acceptOrder(s, 78)).toBe(true);
  });

  it('every piece comes out in the blueprint quality, whatever the smith\'s level', () => {
    const s = newGame();
    s.workers[0].level = 9;
    s.blueprintLevel.nails = 2;
    s.mastery.nails = 5;
    s.inv.copper_ingot = 1;
    expect(enqueue(s, 'nails')).toBe(true);
    expect(runUntil(s, () => s.jobs.length === 0, 300)).toBe(true);
    expect(stock(s)['nails@3']).toBe(1);
  });

  it('a piece too poor for its order goes to the chest and another is made for the order', () => {
    const s = newGame();
    s.mastery.horseshoe = 5;
    s.inv.copper_ingot = 3;
    s.blueprintLevel.horseshoe = 1; // the blueprint gives «good», so the order can be taken
    const o = take(s, 73, 1, 2);
    expect(orderComing(s, o)).toBe(1);
    const first = s.jobs[0];
    first.quality = 1; // decided already: plain
    first.stepIndex = 1;
    first.phase = 'work';
    expect(runUntil(s, () => !s.jobs.includes(first), 60)).toBe(true);
    expect(s.orders).toContain(o);
    expect(o.delivered).toBe(0);
    expect(stock(s)['horseshoe@1']).toBe(1);
    // the order is not left waiting: a new craft is queued for it
    expect(orderComing(s, o)).toBe(1);
  });
});

describe('order size grows with the days', () => {
  it('starts at 4-6, grows and stops at the cap', () => {
    expect(orderQtyRange(0)).toEqual([4, 6]);
    expect(orderQtyRange(4)).toEqual([6, 8]);
    expect(orderQtyRange(1000)).toEqual([20, 30]);
  });
  it('new offers on day 1 hold 4-6 pieces and pay by quantity', () => {
    const s = newGame();
    s.nextOrderAt = 0;
    run(s, 1);
    const o = s.orders[0];
    expect(o.qty).toBeGreaterThanOrEqual(4);
    expect(o.qty).toBeLessThanOrEqual(6);
    expect(o.reward).toBeGreaterThan(ITEMS[o.item].price * 3);
  });
  it('rare offers carry ideas that scale with size, and pay them on completion', () => {
    const s = newGame();
    s.nextOrderAt = 0;
    tick(s, 0.1, () => 0); // rng 0: always the lucky roll
    const o = s.orders[0];
    expect(o.ideas).toBe(Math.max(1, Math.round(o.qty / 4)));
    const t = newGame();
    t.nextOrderAt = 0;
    tick(t, 0.1, () => 0.99);
    expect(t.orders[0].ideas).toBe(0);
    const k = s.knowledge;
    o.accepted = true;
    o.delivered = o.qty - 1;
    o.ideas = 3;
    // hand the last piece over through the public rule
    s.knowledge = k;
    deliverPiece(s, o.id, 2, 1);
    expect(s.knowledge).toBe(k + 3);
  });
});
