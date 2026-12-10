import { describe, expect, it } from 'vitest';
import { build, canBuild, canPlace, footprint, standSpot, tilesOf, enqueue, acceptOrder, startOrder, load, newGame as freshGame, unlock, buyUpgrade, stepTime, upgradeBlocker, upgradeStation, removeStation } from '../state';
import { RECIPE_BY_ID } from '../data';
import { newGame, runUntil } from './setup';

/** Load a save through a stand-in browser storage (tests run without one). */
function reload(old: object) {
  const saved = JSON.stringify(old);
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => saved };
  try {
    return load();
  } finally {
    delete (globalThis as { localStorage?: unknown }).localStorage;
  }
}

describe('smelter', () => {
  it('can be built only after «Плавка меди»', () => {
    const s = freshGame();
    s.coins = 500;
    expect(canBuild(s, 'smelter')).toBe(false);
    expect(build(s, 'smelter', 4, 1)).toBe(false);
    s.knowledge = 4;
    expect(unlock(s, 'copper_ingot')).toBe(true);
    expect(enqueue(s, 'copper_ingot')).toBe(false); // known, but nowhere to smelt yet
    expect(build(s, 'smelter', 4, 1)).toBe(true);
    expect(s.coins).toBe(300);
  });

  it('is big: 2x2 tiles, the smith stands before its front', () => {
    const s = freshGame();
    expect(footprint('smelter')).toEqual({ w: 2, h: 2 });
    expect(footprint('smelter', 1)).toEqual({ w: 2, h: 2 });
    const t = tilesOf('smelter', 4, 1);
    expect(t.body).toHaveLength(4);
    expect(t.front).toEqual([[4, 3], [5, 3]]);
    expect(tilesOf('smelter', 4, 1, 3).front).toEqual([[6, 1], [6, 2]]);
    expect(standSpot({ uid: 1, kind: 'smelter', x: 4, y: 1 })).toEqual({ x: 4.5, y: 3 });
    expect(canPlace(s, 'smelter', 12, 7)).toBe(false); // the front would be off the floor
  });

  it('ore is smelted at the smelter, not in the forge', () => {
    const s = newGame();
    expect(enqueue(s, 'copper_ingot')).toBe(true);
    const job = s.jobs[0];
    expect(runUntil(s, () => s.workers[0].state === 'working', 20)).toBe(true);
    expect(s.stations.find((x) => x.uid === job.stationUid)?.kind).toBe('smelter');
    expect(runUntil(s, () => s.inv.copper_ingot === 1, 30)).toBe(true);
  });

  it('bellows are a forge upgrade: learned first, paid per forge, only that forge is faster', () => {
    const s = newGame();
    const forge = s.stations.find((x) => x.kind === 'forge')!;
    const r = RECIPE_BY_ID.axe;
    const si = r.steps.findIndex((x) => x.station === 'forge');
    s.coins = 1000;
    expect(upgradeBlocker(s, forge.uid)).toMatch(/Меха для горна/);
    expect(buyUpgrade(s, 'bellows')).toBe(true);
    const plain = stepTime(s, r, si, undefined, forge);
    expect(stepTime(s, r, si)).toBeCloseTo(plain);
    const before = s.coins;
    expect(upgradeStation(s, forge.uid)).toBe(true);
    expect(before - s.coins).toBe(80);
    expect(stepTime(s, r, si, undefined, forge)).toBeCloseTo(plain * 0.75);
    // the smelter no longer depends on the bellows
    const sm = s.stations.find((x) => x.kind === 'smelter')!;
    expect(stepTime(s, RECIPE_BY_ID.copper_ingot, 0, undefined, sm)).toBeCloseTo(RECIPE_BY_ID.copper_ingot.steps[0].time);
  });

  it('old saves with the bellows learned get them on every forge', () => {
    const s = newGame();
    s.upgrades.push('bellows');
    const saved = JSON.stringify(s);
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => saved };
    expect(load().stations.find((x) => x.kind === 'forge')!.lvl).toBe(2);
  });

  it('without a smelter a taken order asks for ingots, not ore', () => {
    const s = newGame();
    s.stations = s.stations.filter((x) => x.kind !== 'smelter');
    s.orders.push({ id: 52, item: 'nails', qty: 2, minQuality: 1, reward: 20, urgent: false, accepted: false, expiresAt: 99 });
    acceptOrder(s, 52);
    expect(s.jobs).toHaveLength(0);
    expect(startOrder(s, 52)!.missing).toEqual({ copper_ingot: 2 });
  });

  it('old saves that smelted in the forge get a smelter by it', () => {
    const old = newGame();
    old.stations = old.stations.filter((x) => x.kind !== 'smelter');
    const s = reload(old);
    expect(s.stations.filter((x) => x.kind === 'smelter')).toHaveLength(1);
    expect(enqueue(s, 'copper_ingot')).toBe(true);
    // a smithy that never learned smelting gets none
    expect(reload(freshGame()).stations.some((x) => x.kind === 'smelter')).toBe(false);
  });

  it('a one-tile smelter from an old save that no longer fits moves', () => {
    const old = newGame();
    const st = old.stations.find((x) => x.kind === 'smelter')!;
    st.x = 5; // as a 2x2 it would cover the anvil at (6, 3)
    st.y = 2;
    const s = reload(old);
    const moved = s.stations.find((x) => x.kind === 'smelter')!;
    expect(canPlace(s, 'smelter', moved.x, moved.y, moved.uid)).toBe(true);
  });

  it('fireclay lining: learned first, paid for once, the smelter is faster and gives a bonus ingot', () => {
    const s = newGame();
    const sm = s.stations.find((x) => x.kind === 'smelter')!;
    s.coins = 1000;
    expect(upgradeBlocker(s, sm.uid)).toMatch(/Огнеупорную обмазку/);
    expect(buyUpgrade(s, 'lining')).toBe(true);
    expect(upgradeBlocker(s, sm.uid)).toBeNull();
    const before = s.coins;
    const plain = stepTime(s, RECIPE_BY_ID.copper_ingot, 0);
    expect(upgradeStation(s, sm.uid)).toBe(true);
    expect(before - s.coins).toBe(120);
    expect(sm.lvl).toBe(2);
    expect(upgradeStation(s, sm.uid)).toBe(false);
    expect(stepTime(s, RECIPE_BY_ID.copper_ingot, 0, undefined, sm)).toBeCloseTo(plain * 0.8);
    // every 4th melt gives one more ingot
    s.inv.copper_ore = 20;
    s.inv.coal = 10;
    for (let i = 0; i < 4; i++) enqueue(s, 'copper_ingot');
    expect(runUntil(s, () => s.jobs.length === 0, 300)).toBe(true);
    expect(sm.melts).toBe(4);
    expect(s.inv.copper_ingot).toBe(5);
  });

  it('taking a lined smelter down returns half of the full price', () => {
    const s = newGame();
    const sm = s.stations.find((x) => x.kind === 'smelter')!;
    s.stations.push({ uid: 999, kind: 'smelter', x: 0, y: 8 }); // the last one cannot be taken down
    sm.lvl = 2;
    const c = s.coins;
    removeStation(s, sm.uid);
    expect(s.coins - c).toBe(Math.floor(320 * 0.5));
  });
});
