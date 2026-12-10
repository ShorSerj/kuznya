import { describe, expect, it } from 'vitest';
import { FLOOR_DEFS, GRID_W, STATION_DEFS, WALL_DEFS } from '../data';
import {
  build,
  canPlace,
  enclosedBlocks,
  floorBlocker,
  layFloor,
  removeFloor,
  hallOf,
  inside,
  load,
  moveStation,
  placeWall,
  removeWall,
  removeWallBlocker,
  wallBlocker,
  type Edge,
  type GameState,
} from '../state';
import { walkTo } from '../movement';
import { newGame } from './setup';

const h = (i: number, j: number): Edge => ({ dir: 'h', i, j });
const v = (i: number, j: number): Edge => ({ dir: 'v', i, j });

/** A smithy with money; block (4, 1) lies right of its walled part's lower right block. */
function grown() {
  const s = newGame();
  s.coins = 1000;
  return s;
}

describe('the hall, its floor and walls', () => {
  it('the whole 7 x 6 plot is open from the start; a new smithy is walled round 4 x 2 blocks', () => {
    const s = newGame();
    expect(hallOf().size).toBe(42);
    expect(enclosedBlocks(s.walls).size).toBe(8);
    expect(inside(s, 15, 8)).toBe(true);
    expect(inside(s, 27, 24)).toBe(true);
    expect(inside(s, 28, 4)).toBe(false);
    expect(inside(s, 3, 0)).toBe(false);
    expect(Object.keys(s.walls)).toHaveLength(12);
    expect(GRID_W).toBe(28);
  });

  it('equipment goes outside the walls too, where the workers can walk round to it', () => {
    const s = grown();
    expect(build(s, 'anvil', 20, 14)).toBe(true);
    // behind the right wall: reached round the walls through the door in the front one
    expect(canPlace(s, 'anvil', 17, 6)).toBe(true);
    expect(removeWall(s, v(4, 1))).toBe(true);
    expect(s.coins).toBe(1000 - STATION_DEFS.anvil.cost + WALL_DEFS.wall.cost / 2);
    expect(build(s, 'anvil', 17, 6)).toBe(true);
  });

  it('any wall can come down, even all of them, but not the one with the pickup window', () => {
    const s = newGame();
    expect(removeWallBlocker(s, v(4, 0))).toMatch(/окно выдачи/);
    for (const k of Object.keys(s.walls)) {
      if (k === 'v4,0') continue;
      const [i, j] = k.slice(1).split(',').map(Number);
      expect(removeWall(s, { dir: k[0] as 'h' | 'v', i, j })).toBe(true);
    }
    expect(Object.keys(s.walls)).toEqual(['v4,0']);
    expect(inside(s, 2, 3)).toBe(true);
  });

  it('an equipment row may not cross a wall, and a wall may not cut through equipment', () => {
    const s = grown();
    expect(removeWall(s, v(4, 1))).toBe(true);
    expect(build(s, 'forge', 15, 6)).toBe(true);
    expect(wallBlocker(s, v(4, 1), 'wall')).toMatch(/мешает/);
    expect(placeWall(s, v(4, 1), 'door')).toBe(false);
  });

  it('a wall cannot shut equipment off from the workers, a door can', () => {
    const s = grown();
    // close the front door: the walled part has no other way out
    expect(placeWall(s, h(1, 2), 'wall')).toBe(true);
    expect(canPlace(s, 'barrel', 18, 6)).toBe(false);
    expect(removeWall(s, v(4, 1))).toBe(true);
    expect(build(s, 'barrel', 18, 6)).toBe(true);
    expect(wallBlocker(s, v(4, 1), 'wall')).toMatch(/нужна дверь/);
    expect(placeWall(s, v(4, 1), 'door')).toBe(true);
    expect(placeWall(s, v(4, 1), 'window')).toBe(false);
    expect(wallBlocker(s, v(4, 0), 'window')).toMatch(/окно выдачи/);
    expect(wallBlocker(s, h(9, 0), 'wall')).toMatch(/пределами/);
  });

  it('the pickup window moves to another outer wall, then its old wall can come down', () => {
    const s = grown();
    const win = s.stations.find((x) => x.kind === 'showcase')!;
    // no wall on the far side of the new block yet
    expect(moveStation(s, win.uid, 19, 6)).toBe(false);
    expect(placeWall(s, v(5, 1), 'wall')).toBe(true);
    expect(placeWall(s, v(4, 1), 'door')).toBe(true);
    expect(moveStation(s, win.uid, 19, 6)).toBe(true);
    expect(removeWall(s, v(4, 0))).toBe(true);
    // the window's new wall stays
    expect(removeWallBlocker(s, v(5, 1))).toMatch(/окно выдачи/);
  });

  it('workers walk through doors and open edges, never through walls or windows', () => {
    const walk = (kind: 'door' | 'window' | null) => {
      const s = grown();
      // no way round through the front door
      expect(placeWall(s, h(1, 2), 'wall')).toBe(true);
      if (kind) expect(placeWall(s, v(4, 1), kind)).toBe(true);
      else expect(removeWall(s, v(4, 1))).toBe(true);
      const me = s.workers[0];
      Object.assign(me, { x: 2, y: 6, seg: null, path: [] });
      let maxX = 0;
      for (let t = 0; t < 20 && !walkTo(s, me, { x: 18, y: 6 }, 0.05); t += 0.05) maxX = Math.max(maxX, me.x);
      return { at: { x: me.x, y: me.y }, maxX };
    };
    expect(walk('door').at).toEqual({ x: 18, y: 6 });
    expect(walk(null).at).toEqual({ x: 18, y: 6 });
    expect(walk('window').maxX).toBeLessThan(15.5);
  });

  it('old saves get the starting walls; the pickup window moves to the new right wall', () => {
    const loadOf = (old: GameState) => {
      const saved = JSON.stringify(old);
      (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => saved };
      const s = load();
      delete (globalThis as { localStorage?: unknown }).localStorage;
      return s;
    };
    const old = newGame() as Partial<GameState> & GameState;
    delete (old as Partial<GameState>).walls;
    old.stations.find((x) => x.kind === 'showcase')!.x = 13;
    const s = loadOf(old);
    expect(Object.keys(s.walls)).toHaveLength(12);
    expect(s.stations.find((x) => x.kind === 'showcase')!.x).toBe(15);
  });
});

describe('floor coverings', () => {
  it('a covering is laid on a whole block for its price, replaced, taken up for half; the rules never read it', () => {
    const s = newGame();
    s.coins = 100;
    expect(layFloor(s, 1, 0, 'planks')).toBe(true);
    expect(s.coins).toBe(100 - FLOOR_DEFS.planks.cost);
    expect(floorBlocker(s, 1, 0, 'planks')).toMatch(/уже/);
    expect(floorBlocker(s, 7, 0, 'tiles')).toMatch(/пределами/);
    expect(layFloor(s, 1, 0, 'flags')).toBe(true);
    expect(s.floors).toEqual({ '1,0': 'flags' });
    expect(removeFloor(s, 1, 0)).toBe(true);
    expect(removeFloor(s, 1, 0)).toBe(false);
    expect(s.coins).toBe(100 - FLOOR_DEFS.planks.cost - FLOOR_DEFS.flags.cost + FLOOR_DEFS.flags.cost / 2);
    s.coins = 5;
    expect(layFloor(s, 2, 2, 'tiles')).toBe(false);
  });
});
