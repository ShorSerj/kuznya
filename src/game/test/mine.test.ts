import { describe, expect, it } from 'vitest';
import { MAX_MINERS, MINE } from '../data';
import { MINE_ORES, VEINS, standOf } from '../mineMap';
import {
  activity, buildMine, candidatesOf, cartTotal, count, crushSeconds, digHits, fireWorker, hireBlocker, hireCandidate, learnNode, load,
  mineItems, mineTargetOf, openOres, setMineTarget, mineRemoveBlocker, minePlaceBlocker, moveMine, nodeBlocker, removeMine, save, setMineTask, tick,
} from '../state';
import { NODE_BY_ID } from '../tree';
import { newGame, passDay, run, runUntil } from './setup';

const cand = (name: string, extra = {}) => ({ name, role: 'miner' as const, level: 1, stats: { speed: 2, smithing: 0, carpentry: 0, dig: 2, crush: 2, stamina: 2, ...extra }, traits: [], wage: 5, price: 80 });

/** A smithy that learned «Шахтёры» and hired one miner (stats 2). */
function withMiner() {
  const s = newGame();
  s.coins = 2000;
  expect(learnNode(s, 'helpers')).toBe(true);
  expect(learnNode(s, 'miner')).toBe(true);
  s.minerCandidates = [cand('Гордей')];
  expect(hireCandidate(s, 0, 'miner')).toBe(true);
  return { s, w: s.workers.find((x) => x.role === 'miner')! };
}

describe('mine', () => {
  it('the tree node «Шахтёры» opens the mine and the hiring', () => {
    const s = newGame();
    s.coins = 1000;
    expect(hireBlocker(s, 0, 'miner')).toMatch(/Шахтёры/);
    expect(nodeBlocker(s, NODE_BY_ID.miner)).not.toBeNull();
    learnNode(s, 'helpers');
    expect(learnNode(s, 'miner')).toBe(true);
    expect(s.upgrades).toContain('mining');
    expect(candidatesOf(s, 'miner').filter(Boolean)).toHaveLength(3);
  });

  it('a miner needs no bench; only MAX_MINERS fit', () => {
    const { s, w } = withMiner();
    expect(w.x).toBeLessThan(0);
    for (let i = 0; i < MAX_MINERS; i++) {
      s.minerCandidates = [cand(`Лука${i}`)];
      hireCandidate(s, 0, 'miner');
    }
    expect(s.workers.filter((x) => x.role === 'miner')).toHaveLength(MAX_MINERS);
  });

  it('he breaks a vein, crushes the rock and loads the cart', () => {
    const { s, w } = withMiner();
    expect(runUntil(s, () => cartTotal(s) >= MINE.yield, 150)).toBe(true);
    expect(cartTotal(s)).toBe(MINE.yield);
    expect(Object.keys(s.mine.worked)).toHaveLength(1);
    expect(w.xp).toBeGreaterThan(0);
    expect(activity(s, w)).toBeTruthy();
  });

  it('at first only copper is mined; tin and coal are learned in the tree', () => {
    const { s, w } = withMiner();
    expect(openOres(s)).toEqual(['copper_ore']);
    expect(setMineTarget(s, w.id, 'tin')).toBe(false);
    s.inv = { copper_ore: 500, coal: 0, tin: 0 };
    run(s, 40);
    expect(Object.keys(s.mine.worked).concat(s.mine.taken.map(String)).every((id) => VEINS[Number(id)].ore === 'copper_ore')).toBe(true);
    expect(nodeBlocker(s, NODE_BY_ID.mineTin)).toBeNull();
    expect(learnNode(s, 'mineTin')).toBe(true);
    expect(openOres(s)).toEqual(['copper_ore', 'tin']);
  });

  it('a miner can be told which ore to dig', () => {
    const { s, w } = withMiner();
    learnNode(s, 'mineTin');
    learnNode(s, 'mineCoal');
    s.inv = { copper_ore: 0, coal: 0, tin: 500 };
    expect(setMineTarget(s, w.id, 'coal')).toBe(true);
    expect(mineTargetOf(s, w)).toBe('coal');
    run(s, 60);
    const used = VEINS.filter((v) => s.mine.worked[v.id] !== undefined || s.mine.taken.includes(v.id));
    expect(used.length).toBeGreaterThan(0);
    expect(used.every((v) => v.ore === 'coal')).toBe(true);
    expect(setMineTarget(s, w.id, null)).toBe(true);
    expect(mineTargetOf(s, w)).toBeNull();
  });

  it('old saves with the mine keep tin and coal', () => {
    const { s } = withMiner();
    s.upgrades = s.upgrades.filter((u) => u !== 'mineTin' && u !== 'mineCoal');
    const store: Record<string, string> = {};
    Object.assign(globalThis, { localStorage: { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => (store[k] = v), removeItem: (k: string) => delete store[k] } });
    save(s);
    const back = load()!;
    expect(back.upgrades).toEqual(expect.arrayContaining(['mineTin', 'mineCoal']));
  });

  it('he takes the ore the smithy has least of', () => {
    const { s } = withMiner();
    learnNode(s, 'mineTin');
    learnNode(s, 'mineCoal');
    s.inv = { copper_ore: 500, coal: 500 };
    run(s, 40);
    const first = VEINS.find((v) => s.mine.worked[v.id] !== undefined || s.mine.taken.includes(v.id));
    expect(first?.ore).toBe('tin');
  });

  it('the cart goes to the ore crates when the next day starts', () => {
    const { s } = withMiner();
    s.inv = {};
    s.stations.push({ uid: -30, kind: 'bin', x: 10, y: 8, item: 'tin' });
    s.mine.cart = { copper_ore: 6, tin: 3, coal: 3 };
    passDay(s);
    expect(count(s, 'copper_ore')).toBeGreaterThanOrEqual(6);
    expect(count(s, 'tin')).toBeGreaterThanOrEqual(3);
    expect(count(s, 'coal')).toBeGreaterThanOrEqual(3);
    expect(cartTotal(s)).toBeLessThan(12);
  });

  it('ore that does not fit stays in the cart', () => {
    const { s } = withMiner();
    s.inv = {};
    s.mine.cart = { copper_ore: 9 };
    s.stations = s.stations.filter((x) => x.kind !== 'bin' && x.kind !== 'storage');
    passDay(s);
    expect(s.mine.cart.copper_ore).toBe(9);
  });

  it('a full cart sends him to rest; worked veins open again after a few days', () => {
    const { s, w } = withMiner();
    s.mine.cart = { copper_ore: MINE.cart };
    run(s, 20);
    expect(w.state).toBe('resting');
    s.mine.worked[VEINS[0].id] = 0;
    s.mine.cart = {};
    for (let i = 0; i < MINE.regrowDays; i++) passDay(s);
    expect(s.mine.worked[VEINS[0].id]).toBeUndefined();
  });

  it('at 19:00 he finishes the round, then sleeps; the forge day can start', () => {
    const { s, w } = withMiner();
    run(s, 5);
    tick(s, 1000, () => 0.5);
    expect(s.dayOver).toBe(true);
    expect(runUntil(s, () => w.state === 'resting', 120)).toBe(true);
    passDay(s);
    expect(s.dayOver).toBe(false);
  });

  it('with only «Добывать руду» the rock lies by the stone until a mate crushes it', () => {
    const { s, w } = withMiner();
    expect(setMineTask(s, w.id, 'crush', false)).toBe(true);
    run(s, 60);
    expect(cartTotal(s)).toBe(0);
    expect(MINE_ORES.reduce((a, o) => a + (s.mine.rubble[o] ?? 0), 0)).toBeGreaterThan(0);
  });

  it('firing frees his vein and the save keeps the mine', () => {
    const { s, w } = withMiner();
    run(s, 8);
    fireWorker(s, w.id);
    expect(s.mine.taken).toEqual([]);
    const store: Record<string, string> = {};
    Object.assign(globalThis, { localStorage: { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => (store[k] = v), removeItem: (k: string) => delete store[k] } });
    save(s);
    expect(load().mine).toBeTruthy();
  });

  it('stats: more «Добыча» means fewer blows, more «Дробление» a quicker crush', () => {
    const { w } = withMiner();
    const [hits, crush] = [digHits(w), crushSeconds(w)];
    w.stats.dig = 3;
    w.stats.crush = 3;
    expect(digHits(w)).toBe(hits - 2);
    expect(crushSeconds(w)).toBe(crush - 1);
  });

  it('building: pieces go on free floor only, the cart, stone and a bedroll per miner stay', () => {
    const { s } = withMiner();
    const lantern = mineItems(s).find((i) => i.kind === 'lantern')!;
    expect(minePlaceBlocker(s, 'prop', 30, 30)).toMatch(/скала/);
    expect(minePlaceBlocker(s, 'prop', lantern.x, lantern.y)).toMatch(/занято/);
    const coins = s.coins;
    expect(buildMine(s, 'prop', 0, 0)).toBe(true);
    expect(s.coins).toBeLessThan(coins);
    const prop = mineItems(s).find((i) => i.kind === 'prop')!;
    expect(moveMine(s, prop.uid, 2, -2)).toBe(true);
    expect(removeMine(s, prop.uid)).toBe(true);
    const cart = mineItems(s).find((i) => i.kind === 'cart')!;
    expect(mineRemoveBlocker(s, cart.uid)).not.toBeNull();
    expect(removeMine(s, lantern.uid)).toBe(true);
    // he sleeps on his own bedroll
    expect(standOf(mineItems(s).find((i) => i.kind === 'bedroll')!).x).toBeLessThan(0);
  });
});
