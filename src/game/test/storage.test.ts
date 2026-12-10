import { describe, expect, it } from 'vitest';
import { binCap, buyUpgrade, chestCap, storageCap, upgradeBlocker, upgradeStation, build, canPlace, footprint, load, standSpot, tilesOf, newGame as freshGame } from '../state';
import { newGame } from './setup';

function reload(old: object) {
  const saved = JSON.stringify(old);
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => saved };
  try {
    return load();
  } finally {
    delete (globalThis as { localStorage?: unknown }).localStorage;
  }
}

describe('ore crates', () => {
  it('ore, coal and tin lie in a big 3x3 crate; ingots and wood keep one tile', () => {
    expect(footprint('bin', 0, 'copper_ore')).toEqual({ w: 3, h: 3 });
    expect(footprint('bin', 1, 'tin')).toEqual({ w: 3, h: 3 });
    expect(footprint('bin', 0, 'coal')).toEqual({ w: 3, h: 3 });
    expect(footprint('bin', 0, 'copper_ingot')).toEqual({ w: 1, h: 1 });
    expect(footprint('bin', 0, 'wood')).toEqual({ w: 1, h: 1 });
    const t = tilesOf('bin', 2, 4, 0, 'copper_ore');
    expect(t.body).toHaveLength(9);
    expect(t.front).toEqual([[2, 7], [3, 7], [4, 7]]);
    expect(standSpot({ uid: 1, kind: 'bin', x: 2, y: 4, item: 'coal' })).toEqual({ x: 3, y: 7 });
  });

  it('a crate needs room for all 3x3 tiles and its front', () => {
    const s = freshGame();
    s.coins = 500;
    s.unlocked.push('copper_ingot');
    expect(canPlace(s, 'bin', 11, 6, undefined, 0, 'copper_ore')).toBe(false); // on the starting storages
    expect(canPlace(s, 'bin', 2, 6, undefined, 0, 'copper_ore')).toBe(false); // front off the floor
    expect(canPlace(s, 'bin', 2, 6, undefined, 0, 'wood')).toBe(true); // a one-tile storage fits there
    expect(build(s, 'bin', 2, 4, 'copper_ore')).toBe(true);
    expect(canPlace(s, 'anvil', 4, 6)).toBe(false); // inside the crate
  });

  it('a one-tile crate from an old save that no longer fits moves, outside the walls if need be', () => {
    const old = newGame();
    const ore = old.stations.find((x) => x.item === 'copper_ore')!;
    const coal = old.stations.find((x) => x.item === 'coal')!;
    // where the one-tile crates of old saves stood, side by side: as 3x3 they overlap
    Object.assign(ore, { x: 12, y: 4 });
    Object.assign(coal, { x: 13, y: 4 });
    const s = reload(old);
    for (const item of ['copper_ore', 'coal'] as const) {
      const st = s.stations.find((x) => x.item === item)!;
      expect(canPlace(s, 'bin', st.x, st.y, st.uid, st.rot, item)).toBe(true);
    }
    expect(s.inv).toEqual(old.inv);

    // no room left for a 3x3 crate inside the walls (one-tile storages along rows 4 and 6): they move outside them,
    // the whole plot is open (with no room anywhere they would be taken down for their full price)
    const full = newGame();
    for (let x = 0; x < 16; x += 1) for (const y of [4, 6]) full.stations.push({ uid: 500 + x * 10 + y, kind: 'bin', x, y, item: 'wood' });
    const r = reload(full);
    for (const item of ['copper_ore', 'coal'] as const) {
      const st = r.stations.find((x) => x.item === item)!;
      expect(st.y >= 9 || st.x >= 16).toBe(true);
    }
    expect(r.coins).toBe(full.coins);
    expect(r.inv).toEqual(full.inv);
  });
});

describe('storages II', () => {
  it('level-2 storages and chests need the tree node, cost more and hold twice as much', () => {
    const s = newGame();
    s.coins = 1000;
    expect(build(s, 'bin', 1, 4, 'coal', 0, 2)).toBe(false);
    expect(buyUpgrade(s, 'storage2')).toBe(true);
    const before = s.coins;
    expect(build(s, 'bin', 1, 4, 'wood', 0, 2)).toBe(true);
    expect(s.coins).toBe(before - 90);
    const bin = s.stations.at(-1)!;
    expect(bin.lvl).toBe(2);
    expect(binCap(bin)).toBe(60);
    expect(storageCap(s, 'wood')).toBe(30 + 60);
  });

  it('upgrading a placed storage pays the difference and keeps it in place', () => {
    const s = newGame();
    s.coins = 1000;
    const chest = s.stations.find((x) => x.kind === 'chest')!;
    expect(upgradeBlocker(s, chest.uid)).toMatch(/Хранилища II/);
    buyUpgrade(s, 'storage2');
    const before = s.coins;
    const goods = storageCap(s, 'axe');
    expect(upgradeStation(s, chest.uid)).toBe(true);
    expect(s.coins).toBe(before - 40);
    expect(chestCap(chest)).toBe(40);
    expect(storageCap(s, 'axe')).toBe(goods + 20);
    expect(upgradeStation(s, chest.uid)).toBe(false);
  });
});
