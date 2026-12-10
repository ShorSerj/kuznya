import { describe, expect, it } from 'vitest';
import { FOREST, MAX_LUMBERJACKS } from '../data';
import { CUT_TREES } from '../forestMap';
import {
  activity, candidatesOf, count, fireWorker, hireBlocker, hireCandidate, learnNode, load, nodeBlocker, tick, save,
} from '../state';
import { NODE_BY_ID } from '../tree';
import { newGame, passDay, run, runUntil } from './setup';

/** A smithy that learned «Лесорубы» and hired one woodcutter (stats 2). */
function withLumberjack() {
  const s = newGame();
  s.coins = 1000;
  s.unlocked.push('axe');
  expect(learnNode(s, 'helpers')).toBe(true);
  expect(learnNode(s, 'lumber')).toBe(true);
  s.lumberCandidates = [{ name: 'Фрол', role: 'lumberjack', level: 1, stats: { speed: 2, smithing: 0, carpentry: 0, chop: 2 }, traits: [], wage: 4, price: 70 }];
  expect(hireCandidate(s, 0, 'lumberjack')).toBe(true);
  return { s, w: s.workers.find((x) => x.role === 'lumberjack')! };
}

describe('forest', () => {
  it('the tree node «Лесорубы» opens the forest and the hiring', () => {
    const s = newGame();
    s.coins = 1000;
    expect(hireBlocker(s, 0, 'lumberjack')).toMatch(/Лесорубы/);
    expect(nodeBlocker(s, NODE_BY_ID.lumber)).not.toBeNull();
    s.unlocked.push('axe');
    learnNode(s, 'helpers');
    expect(learnNode(s, 'lumber')).toBe(true);
    expect(s.upgrades).toContain('lumber');
    expect(candidatesOf(s, 'lumberjack').filter(Boolean)).toHaveLength(3);
  });

  it('a woodcutter needs no bench and is not counted with the smiths', () => {
    const { s, w } = withLumberjack();
    expect(w.x).toBeLessThan(0); // far off the forge floor
    expect(s.workers.filter((x) => x.role === 'lumberjack')).toHaveLength(1);
    // a second and a third: only MAX_LUMBERJACKS fit
    for (let i = 0; i < MAX_LUMBERJACKS; i++) {
      s.lumberCandidates = [{ name: `Лука${i}`, role: 'lumberjack', level: 1, stats: { speed: 2, smithing: 0, carpentry: 0, chop: 2 }, traits: [], wage: 4, price: 70 }];
      hireCandidate(s, 0, 'lumberjack');
    }
    expect(s.workers.filter((x) => x.role === 'lumberjack')).toHaveLength(MAX_LUMBERJACKS);
  });

  it('he fells, saws, splits and loads the cart', () => {
    const { s, w } = withLumberjack();
    expect(runUntil(s, () => s.forest.cart >= FOREST.yield, 120)).toBe(true);
    expect(s.forest.cart).toBe(FOREST.yield);
    expect(Object.keys(s.forest.felled)).toHaveLength(1);
    expect(w.xp).toBeGreaterThan(0);
    expect(activity(s, w)).toBeTruthy();
  });

  it('the cart goes to the wood storage when the next day starts', () => {
    const { s } = withLumberjack();
    s.inv.wood = 0;
    run(s, 100);
    const cart = s.forest.cart;
    expect(cart).toBeGreaterThan(0);
    passDay(s);
    expect(count(s, 'wood')).toBeGreaterThanOrEqual(cart);
    expect(s.forest.cart).toBeLessThan(cart);
  });

  it('firewood that does not fit stays in the cart', () => {
    const { s } = withLumberjack();
    s.forest.cart = 30;
    s.inv.wood = 0;
    s.stations = s.stations.filter((x) => !(x.kind === 'bin' && x.item === 'wood'));
    // no wood storage at all: nothing can be unloaded
    s.stations = s.stations.filter((x) => x.kind !== 'storage');
    passDay(s);
    expect(count(s, 'wood')).toBe(0);
    expect(s.forest.cart).toBe(30);
  });

  it('a full cart sends him to rest; felled trees grow back after a few days', () => {
    const { s, w } = withLumberjack();
    s.forest.cart = FOREST.cart;
    run(s, 20);
    expect(w.state).toBe('resting');
    expect(s.forest.felled).toEqual({});
    s.forest.felled[CUT_TREES[0].id] = 0;
    s.forest.cart = 0;
    for (let i = 0; i < FOREST.regrowDays; i++) passDay(s);
    expect(s.forest.felled[CUT_TREES[0].id]).toBeUndefined();
  });

  it('at 19:00 he finishes the round, then goes to sleep; the forge day can start', () => {
    const { s, w } = withLumberjack();
    run(s, 5);
    tick(s, 1000, () => 0.5);
    expect(s.dayOver).toBe(true);
    expect(runUntil(s, () => w.state === 'resting', 120)).toBe(true);
    passDay(s);
    expect(s.dayOver).toBe(false);
  });

  it('the forge keeps working while he is in the forest, and the save keeps the forest', () => {
    const { s, w } = withLumberjack();
    run(s, 30);
    fireWorker(s, w.id);
    expect(s.workers.some((x) => x.role === 'lumberjack')).toBe(false);
    expect(s.forest.taken).toEqual([]);
    const store: Record<string, string> = {};
    Object.assign(globalThis, { localStorage: { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => (store[k] = v), removeItem: (k: string) => delete store[k] } });
    save(s);
    expect(load().forest).toBeTruthy();
  });
});
