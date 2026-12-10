import { describe, expect, it } from 'vitest';
import { isSmelting, build, canBuild, canBuy, enqueue, footprint, learnNode, nodeBlocker, openOres, setMineTarget, stepTime, unlock } from '../state';
import { RECIPE_BY_ID } from '../data';
import { NODE_BY_ID } from '../tree';
import { unlockCards } from '../blueprints';
import { newGame, runUntil } from './setup';

/** A smithy that has learned the road to iron: bronze, the bellows and the lining. */
function ironSmithy() {
  const s = newGame();
  s.coins = 2000;
  s.knowledge = 100;
  for (const id of ['bellows', 'bronze', 'lining', 'bloomery']) expect(learnNode(s, id)).toBe(true);
  return s;
}

describe('bloomery', () => {
  it('opens with its tree node, after the lining and bronze', () => {
    const s = newGame();
    s.coins = 2000;
    s.knowledge = 100;
    expect(nodeBlocker(s, NODE_BY_ID.bloomery)).not.toBeNull();
    expect(canBuild(s, 'bloomery')).toBe(false);
    expect(canBuy(s, 'iron_ore')).toBe(false);
    const t = ironSmithy();
    expect(t.unlocked).toContain('iron_bloom');
    expect(canBuild(t, 'bloomery')).toBe(true);
    expect(canBuy(t, 'iron_ore')).toBe(true);
    expect(unlock(t, 'iron_bloom')).toBe(false); // already known
  });

  it('is 2x2 and can be built for 260 coins', () => {
    const s = ironSmithy();
    expect(footprint('bloomery')).toEqual({ w: 2, h: 2 });
    const coins = s.coins;
    expect(build(s, 'bloomery', 4, 5)).toBe(true);
    expect(s.coins).toBe(coins - 260);
  });

  it('a bloom is made from ore and coal at the bloomery, and the forge bellows do not speed it up', () => {
    const s = ironSmithy();
    expect(enqueue(s, 'iron_bloom')).toBe(false); // nowhere to smelt yet
    expect(build(s, 'bloomery', 4, 5)).toBe(true);
    // storages for the new ore and the blooms
    s.stations.push({ uid: -30, kind: 'bin', x: 7, y: 5, item: 'iron_ore' }, { uid: -31, kind: 'bin', x: 11, y: 8, item: 'iron_bloom' });
    s.inv = { iron_ore: 3, coal: 2, wood: 2 };
    expect(enqueue(s, 'iron_bloom')).toBe(true);
    const job = s.jobs[0];
    expect(runUntil(s, () => s.workers[0].state === 'working', 30)).toBe(true);
    expect(s.stations.find((x) => x.uid === job.stationUid)?.kind).toBe('bloomery');
    expect(runUntil(s, () => s.inv.iron_bloom === 1, 60)).toBe(true);
    expect(s.inv.iron_ore ?? 0).toBe(0);
    expect(stepTime(s, RECIPE_BY_ID.iron_bloom, 0)).toBeCloseTo(30);
  });
});

describe('iron ore in the mine', () => {
  it('miners learn it in the tree, and it is chosen like the other ores', () => {
    const s = ironSmithy();
    for (const id of ['helpers', 'miner', 'mineTin', 'mineCoal']) expect(learnNode(s, id)).toBe(true);
    expect(openOres(s)).not.toContain('iron_ore');
    expect(learnNode(s, 'mineIron')).toBe(true);
    expect(openOres(s)).toContain('iron_ore');
    expect(setMineTarget(s, -1, 'iron_ore')).toBe(false); // no such miner
  });
});

describe('from bloom to iron', () => {
  it('«Железо» forges bars from a bloom; it is not smelting for helpers', () => {
    const s = ironSmithy();
    expect(nodeBlocker(s, NODE_BY_ID.iron)).toBeNull();
    expect(learnNode(s, 'iron')).toBe(true);
    expect(isSmelting(RECIPE_BY_ID.iron_bloom)).toBe(true);
    expect(isSmelting(RECIPE_BY_ID.iron_bar)).toBe(false);
    s.stations.push({ uid: -31, kind: 'bin', x: 11, y: 8, item: 'iron_bar' }, { uid: -32, kind: 'bin', x: 12, y: 8, item: 'iron_bloom' });
    s.workers[0].level = 5; // a master forges it by himself, no mini-game
    s.inv = { iron_bloom: 1, wood: 2 };
    expect(enqueue(s, 'iron_bar')).toBe(true);
    runUntil(s, () => (s.inv.iron_bar ?? 0) === 2, 120);
    expect(s.inv.iron_bar).toBe(2);
    expect(s.inv.iron_bloom ?? 0).toBe(0);
  });

  it('planned iron blueprints stay unavailable', () => {
    const s = ironSmithy();
    learnNode(s, 'iron');
    expect(unlockCards(s, true).some((c) => c.key.startsWith('f_'))).toBe(false);
  });
});
