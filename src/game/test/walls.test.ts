import { describe, expect, it } from 'vitest';
import { GRID_W, WALL_DEFS } from '../data';
import { build, canPlace, hallOf, inside, load, moveStation, placeWall, removeWall, removeWallBlocker, wallBlocker, type Edge, type GameState } from '../state';
import { walkTo } from '../movement';
import { newGame } from './setup';

const h = (i: number, j: number): Edge => ({ dir: 'h', i, j });
const v = (i: number, j: number): Edge => ({ dir: 'v', i, j });

/** Walls around block (4, 1), right of the hall's lower right block, bought one by one. */
function encloseRight(s: GameState) {
  expect(placeWall(s, h(4, 1), 'wall')).toBe(true);
  expect(placeWall(s, h(4, 2), 'wall')).toBe(true);
  expect(placeWall(s, v(5, 1), 'window')).toBe(true);
}

describe('walls and building the hall', () => {
  it('a new smithy stands in 4 x 2 blocks of 4 x 4 tiles, closed all round', () => {
    const s = newGame();
    expect(hallOf(s.walls).size).toBe(8);
    expect(inside(s, 15, 8)).toBe(true);
    expect(inside(s, 16, 4)).toBe(false);
    expect(inside(s, 3, 9)).toBe(false);
    expect(inside(s, 3, 0)).toBe(false);
    expect(Object.keys(s.walls)).toHaveLength(12);
    expect(GRID_W).toBe(28);
  });

  it('walls round new ground make it hall; equipment goes there once the wall between is down', () => {
    const s = newGame();
    s.coins = 1000;
    encloseRight(s);
    expect(s.coins).toBe(1000 - 2 * WALL_DEFS.wall.cost - WALL_DEFS.window.cost);
    expect(inside(s, 17, 6)).toBe(true);
    // closed off by the old right wall: nobody can walk there yet
    expect(canPlace(s, 'anvil', 17, 6)).toBe(false);
    expect(removeWallBlocker(s, v(4, 1))).toBeNull();
    expect(removeWall(s, v(4, 1))).toBe(true);
    expect(s.coins).toBe(1000 - 2 * WALL_DEFS.wall.cost - WALL_DEFS.window.cost + WALL_DEFS.wall.cost / 2);
    expect(build(s, 'anvil', 17, 6)).toBe(true);
    // the smith walks there to work
    s.inv.copper_ingot = 0;
  });

  it('an equipment row may not cross a wall, and a wall may not cut through equipment', () => {
    const s = newGame();
    s.coins = 1000;
    encloseRight(s);
    expect(removeWall(s, v(4, 1))).toBe(true);
    // a forge two wide over the old wall line is fine now; put the wall back and it is cut
    expect(build(s, 'forge', 15, 6)).toBe(true);
    expect(wallBlocker(s, v(4, 1), 'wall')).toMatch(/мешает/);
    expect(placeWall(s, v(4, 1), 'door')).toBe(false);
  });

  it('a wall cannot shut equipment off from the workers, a door can', () => {
    const s = newGame();
    s.coins = 1000;
    encloseRight(s);
    expect(removeWall(s, v(4, 1))).toBe(true);
    expect(build(s, 'barrel', 18, 6)).toBe(true);
    expect(wallBlocker(s, v(4, 1), 'wall')).toMatch(/нужна дверь/);
    expect(placeWall(s, v(4, 1), 'door')).toBe(true);
    expect(placeWall(s, v(4, 1), 'window')).toBe(false);
  });

  it('a wall cannot come down when the hall would lose equipment, or where the pickup window is', () => {
    const s = newGame();
    s.coins = 1000;
    // the back wall: the whole hall would open to the street
    expect(removeWallBlocker(s, h(0, 0))).toMatch(/без стен/);
    expect(removeWall(s, h(0, 0))).toBe(false);
    expect(removeWallBlocker(s, v(4, 0))).toMatch(/окно выдачи/);
    expect(wallBlocker(s, v(4, 0), 'window')).toMatch(/окно выдачи/);
    expect(wallBlocker(s, h(9, 0), 'wall')).toMatch(/пределами/);
    s.coins = 10;
    expect(placeWall(s, h(5, 3), 'wall')).toBe(false);
  });

  it('the pickup window moves to another outer wall, then its old wall can come down', () => {
    const s = newGame();
    s.coins = 1000;
    encloseRight(s);
    const win = s.stations.find((x) => x.kind === 'showcase')!;
    // the far wall of the new block has a window: the pickup window wants a plain wall
    expect(moveStation(s, win.uid, 19, 6)).toBe(false);
    expect(moveStation(s, win.uid, 15, 6)).toBe(false); // the old right wall is inside now
    expect(placeWall(s, v(5, 1), 'wall')).toBe(true);
    expect(removeWall(s, v(4, 1))).toBe(true);
    expect(moveStation(s, win.uid, 19, 6)).toBe(true);
    expect(win.x).toBe(19);
  });

  it('workers walk through doors, never through walls or windows', () => {
    const walk = (kind: 'door' | 'window') => {
      const s = newGame();
      s.coins = 1000;
      encloseRight(s);
      expect(placeWall(s, v(4, 1), kind)).toBe(true);
      const me = s.workers[0];
      Object.assign(me, { x: 2, y: 6, seg: null, path: [] });
      let maxX = 0;
      for (let t = 0; t < 20 && !walkTo(s, me, { x: 18, y: 6 }, 0.05); t += 0.05) maxX = Math.max(maxX, me.x);
      return { at: { x: me.x, y: me.y }, maxX };
    };
    expect(walk('door').at).toEqual({ x: 18, y: 6 });
    expect(walk('window').maxX).toBeLessThan(15.5);
  });

  it('old saves get the starting walls; the pickup window moves to the new right wall', () => {
    const old = newGame() as Partial<GameState> & GameState;
    delete (old as Partial<GameState>).walls;
    old.stations.find((x) => x.kind === 'showcase')!.x = 13;
    const saved = JSON.stringify(old);
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => saved };
    const s = load();
    delete (globalThis as { localStorage?: unknown }).localStorage;
    expect(Object.keys(s.walls)).toHaveLength(12);
    expect(s.stations.find((x) => x.kind === 'showcase')!.x).toBe(15);
    expect(s.stations.filter((x) => x.kind === 'showcase')).toHaveLength(1);
  });
});
