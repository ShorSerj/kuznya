import { describe, expect, it } from 'vitest';
import { FOREST, MAX_LUMBERJACKS } from '../data';
import { logHits, maxEnergy, sawSeconds, setLumberTask, treeHits } from '../state';
import { CUT_TREES } from '../forestMap';
import {
  activity, candidatesOf, count, fireWorker, hireBlocker, hireCandidate, learnNode, load, nodeBlocker, tick, save,
} from '../state';
import { NODE_BY_ID } from '../tree';
import { buildForest, forestPlaceBlocker, forestRemoveBlocker, itemsOf, moveForest, removeForest } from '../state';
import { standOf } from '../forestMap';
import { newGame, passDay, run, runUntil } from './setup';

/** A smithy that learned «Лесорубы» and hired one woodcutter (stats 2). */
function withLumberjack() {
  const s = newGame();
  s.coins = 1000;
  s.unlocked.push('axe');
  expect(learnNode(s, 'helpers')).toBe(true);
  expect(learnNode(s, 'lumber')).toBe(true);
  s.lumberCandidates = [{ name: 'Фрол', role: 'lumberjack', level: 1, stats: { speed: 2, smithing: 0, carpentry: 0, chop: 2, saw: 2, stamina: 2 }, traits: [], wage: 4, price: 70 }];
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
      s.lumberCandidates = [{ name: `Лука${i}`, role: 'lumberjack', level: 1, stats: { speed: 2, smithing: 0, carpentry: 0, chop: 2, saw: 2, stamina: 2 }, traits: [], wage: 4, price: 70 }];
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

  it('stats: more «Рубка» means fewer blows, more «Распил» a quicker saw, stamina counts in points', () => {
    const { w } = withLumberjack();
    const [tree, log, saw, hp] = [treeHits(w), logHits(w), sawSeconds(w), maxEnergy(w)];
    w.stats.chop = 3;
    w.stats.saw = 3;
    w.stats.stamina = 3;
    expect(treeHits(w)).toBe(tree - 2);
    expect(logHits(w)).toBe(log - 2);
    expect(sawSeconds(w)).toBe(saw - 1);
    expect(maxEnergy(w)).toBe(hp + 20);
    w.traits = ['axeman', 'frail'];
    expect(treeHits(w)).toBe(tree - 4);
    expect(maxEnergy(w)).toBe(hp + 10);
  });

  it('two woodcutters share the work: one fells and saws, the other splits and loads', () => {
    const { s, w } = withLumberjack();
    s.lumberCandidates = [{ name: 'Лука', role: 'lumberjack', level: 1, stats: { speed: 2, smithing: 0, carpentry: 0, chop: 2, saw: 2, stamina: 2 }, traits: [], wage: 4, price: 70 }];
    expect(hireCandidate(s, 0, 'lumberjack')).toBe(true);
    const mate = s.workers.filter((x) => x.role === 'lumberjack')[1];
    expect(setLumberTask(s, w.id, 'split', false)).toBe(true);
    setLumberTask(s, mate.id, 'fell', false);
    setLumberTask(s, mate.id, 'saw', false);
    expect(runUntil(s, () => s.forest.cart >= FOREST.yield, 200)).toBe(true);
    expect(w.lj!.carry).not.toBe('firewood');
  });

  it('he sleeps when his stamina is gone and gets up rested', () => {
    const { s, w } = withLumberjack();
    w.lj!.energy = 0.2;
    expect(runUntil(s, () => w.state === 'resting' && w.lj!.phase === 'toBed', 100)).toBe(true);
    expect(runUntil(s, () => w.lj!.phase !== 'toBed', 300)).toBe(true);
    expect(w.lj!.energy).toBeGreaterThanOrEqual(maxEnergy(w) - 1);
  });

  it('building on the clearing: buy, place, no overlap, not off the clearing', () => {
    const { s } = withLumberjack();
    const coins = s.coins;
    expect(forestPlaceBlocker(s, 'torch', 20, 20)).toMatch(/поляна/);
    // the cart stands at (-1,-4) 2x2
    expect(forestPlaceBlocker(s, 'torch', -1, -4)).toBe('Место занято.');
    expect(buildForest(s, 'torch', 0, 0)).toBe(true);
    expect(s.coins).toBe(coins - 150);
    expect(itemsOf(s).some((i) => i.kind === 'torch')).toBe(true);
    expect(buildForest(s, 'torch', 0, 0)).toBe(false);
    expect(buildForest(s, 'cart', 4, 4)).toBe(false); // not for sale
    s.coins = 10;
    expect(buildForest(s, 'bedroll', 4, -3)).toBe(false);
  });

  it('moving a sawhorse changes where the woodcutter works; the last working pieces stay', () => {
    const { s } = withLumberjack();
    const saw = itemsOf(s).find((i) => i.kind === 'sawhorse')!;
    const before = standOf(saw);
    expect(moveForest(s, saw.uid, 0, 2, 1)).toBe(true);
    expect(standOf(saw)).not.toEqual(before);
    expect(forestRemoveBlocker(s, saw.uid)).not.toBeNull();
    expect(removeForest(s, saw.uid)).toBe(false);
    expect(runUntil(s, () => s.forest.cart >= FOREST.yield, 200)).toBe(true);
    // a second block can go
    s.coins = 1000;
    expect(buildForest(s, 'block', 5, -2)).toBe(true);
    const extra = itemsOf(s).filter((i) => i.kind === 'block')[1];
    const coins = s.coins;
    expect(removeForest(s, extra.uid)).toBe(true);
    expect(s.coins).toBeGreaterThan(coins);
  });

  it('a second bedroll is the second woodcutter\'s bed', () => {
    const { s } = withLumberjack();
    s.coins = 1000;
    s.lumberCandidates = [{ name: 'Лука', role: 'lumberjack', level: 1, stats: { speed: 2, smithing: 0, carpentry: 0, chop: 2, saw: 2, stamina: 2 }, traits: [], wage: 4, price: 70 }];
    hireCandidate(s, 0, 'lumberjack');
    expect(forestRemoveBlocker(s, itemsOf(s).find((i) => i.kind === 'bedroll')!.uid)).not.toBeNull();
    expect(buildForest(s, 'bedroll', 5, -2)).toBe(true);
  });
});
