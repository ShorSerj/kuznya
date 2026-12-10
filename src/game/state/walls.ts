// Walls of the hall («Строительство»): the plot is PLOT_W x PLOT_H blocks («огромные клетки», BLOCK x BLOCK tiles),
// a wall segment stands on one block edge. The hall is every block the walls close in (doors and windows close it
// too); equipment and workers stay inside it. A wall or window blocks walking across its edge, a door does not.
//
// Edge keys: `h{i},{j}` lies along the top of block (i, j), the line y = 1 + BLOCK*j, tiles x BLOCK*i..BLOCK*i+3;
// `v{i},{j}` along the left of block (i, j), the line x = BLOCK*i, rows of block row j. j/i may equal PLOT_H/PLOT_W
// for the bottom and right border.

import { BLOCK, PLOT_H, PLOT_W, REFUND, SHOWCASE_SPOT, START_HALL, WALL_DEFS, type WallKind } from '../data';
import { log } from './inventory';
import { stationName, tilesOf } from './layout';
import type { GameState, Station } from './types';

export type Edge = { dir: 'h' | 'v'; i: number; j: number };
export const edgeKey = (e: Edge) => `${e.dir}${e.i},${e.j}`;
export function parseEdge(k: string): Edge {
  const [i, j] = k.slice(1).split(',').map(Number);
  return { dir: k[0] as 'h' | 'v', i, j };
}

/** Is this edge on the plot? */
export function onPlot(e: Edge) {
  if (e.dir === 'h') return e.i >= 0 && e.i < PLOT_W && e.j >= 0 && e.j <= PLOT_H;
  return e.i >= 0 && e.i <= PLOT_W && e.j >= 0 && e.j < PLOT_H;
}

/** The two blocks an edge parts (one may lie off the plot). */
export function sides(e: Edge): [[number, number], [number, number]] {
  return e.dir === 'h' ? [[e.i, e.j - 1], [e.i, e.j]] : [[e.i - 1, e.j], [e.i, e.j]];
}

/** Walls of the starting hall: closed all round, a window in the back wall, a door in the front one. */
export function defaultWalls(): Record<string, WallKind> {
  const w: Record<string, WallKind> = {};
  const { w: W, h: H } = START_HALL;
  for (let i = 0; i < W; i++) {
    w[`h${i},0`] = 'wall';
    w[`h${i},${H}`] = 'wall';
  }
  for (let j = 0; j < H; j++) {
    w[`v0,${j}`] = 'wall';
    w[`v${W},${j}`] = 'wall';
  }
  w['h1,0'] = 'window';
  w[`h1,${H}`] = 'door';
  return w;
}

const blockKey = (i: number, j: number) => `${i},${j}`;
const cache = new WeakMap<object, { sig: string; hall: Set<string> }>();

/** Blocks inside the walls: those the street (around the plot) cannot reach without crossing a wall. */
export function hallOf(walls: Record<string, WallKind>): Set<string> {
  const sig = Object.keys(walls).sort().join(';');
  const hit = cache.get(walls);
  if (hit && hit.sig === sig) return hit.hall;
  const out = new Set<string>([blockKey(-1, -1)]);
  const queue: [number, number][] = [[-1, -1]];
  while (queue.length) {
    const [i, j] = queue.pop()!;
    const steps: [number, number, string][] = [
      [i + 1, j, `v${i + 1},${j}`],
      [i - 1, j, `v${i},${j}`],
      [i, j + 1, `h${i},${j + 1}`],
      [i, j - 1, `h${i},${j}`],
    ];
    for (const [ni, nj, ek] of steps) {
      if (ni < -1 || nj < -1 || ni > PLOT_W || nj > PLOT_H || out.has(blockKey(ni, nj)) || walls[ek]) continue;
      out.add(blockKey(ni, nj));
      queue.push([ni, nj]);
    }
  }
  const hall = new Set<string>();
  for (let i = 0; i < PLOT_W; i++) for (let j = 0; j < PLOT_H; j++) if (!out.has(blockKey(i, j))) hall.add(blockKey(i, j));
  cache.set(walls, { sig, hall });
  return hall;
}

/** The block a tile lies in. */
export const blockOf = (x: number, y: number): [number, number] => [Math.floor(x / BLOCK), Math.floor((y - 1) / BLOCK)];

/** A floor tile inside the hall. */
export function inside(s: GameState, x: number, y: number) {
  if (x < 0 || y < 1) return false;
  const [i, j] = blockOf(x, y);
  return hallOf(s.walls).has(blockKey(i, j));
}

/** The edge between two tiles side by side, if a block line runs between them. */
export function edgeBetween(ax: number, ay: number, bx: number, by: number): Edge | null {
  if (ay === by && Math.abs(ax - bx) === 1) {
    const x = Math.max(ax, bx);
    return x % BLOCK === 0 ? { dir: 'v', i: x / BLOCK, j: Math.floor((ay - 1) / BLOCK) } : null;
  }
  if (ax === bx && Math.abs(ay - by) === 1) {
    const y = Math.max(ay, by);
    return (y - 1) % BLOCK === 0 ? { dir: 'h', i: Math.floor(ax / BLOCK), j: (y - 1) / BLOCK } : null;
  }
  return null;
}

/** Any wall piece (a door too) between two tiles side by side. */
export function wallBetween(s: GameState, ax: number, ay: number, bx: number, by: number) {
  const e = edgeBetween(ax, ay, bx, by);
  return e ? s.walls[edgeKey(e)] : undefined;
}

/** Can a worker step between two tiles side by side? Walls and windows stop him, a door does not. */
export function passable(s: GameState, ax: number, ay: number, bx: number, by: number) {
  const w = wallBetween(s, ax, ay, bx, by);
  return !w || w === 'door';
}

/** Tiles on each side of an edge, pairwise across it. */
function across(e: Edge): [[number, number], [number, number]][] {
  const out: [[number, number], [number, number]][] = [];
  for (let k = 0; k < BLOCK; k++) {
    if (e.dir === 'h') {
      const x = e.i * BLOCK + k;
      const y = e.j * BLOCK + 1;
      out.push([[x, y - 1], [x, y]]);
    } else {
      const x = e.i * BLOCK;
      const y = e.j * BLOCK + 1 + k;
      out.push([[x - 1, y], [x, y]]);
    }
  }
  return out;
}

/** The pickup window, if it stands against this edge (it is built into the wall). */
export function showcaseOn(s: GameState, e: Edge): Station | undefined {
  return s.stations.find((st) => st.kind === 'showcase' && showcaseEdges(st).some((x) => edgeKey(x) === edgeKey(e)));
}

/** The tile behind each tile of the pickup window: the wall it is built into. */
export function behindShowcase(st: Pick<Station, 'kind' | 'x' | 'y' | 'rot'>) {
  const rot = st.rot ?? 0;
  const [dx, dy] = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ][rot];
  return tilesOf('showcase', st.x, st.y, st.rot).body.map(([x, y]) => ({ from: [x, y] as [number, number], to: [x + dx, y + dy] as [number, number] }));
}

function showcaseEdges(st: Station) {
  return behindShowcase(st).flatMap(({ from, to }) => edgeBetween(from[0], from[1], to[0], to[1]) ?? []);
}

/** Can the pickup window stand here: every tile of it against a plain wall with the street behind. */
export function showcaseFits(s: GameState, x: number, y: number, rot: Station['rot']) {
  return behindShowcase({ kind: 'showcase', x, y, rot }).every(({ from, to }) => {
    return wallBetween(s, from[0], from[1], to[0], to[1]) === 'wall' && !inside(s, to[0], to[1]);
  });
}

/** Station whose body or work line lies on both sides of this edge. */
function stationAcross(s: GameState, e: Edge) {
  const pairs = across(e).map(([a, b]) => [a.join(','), b.join(',')]);
  return s.stations.find((st) => {
    const t = tilesOf(st.kind, st.x, st.y, st.rot, st.item);
    const mine = new Set([...t.body, ...t.front].map((p) => p.join(',')));
    return pairs.some(([a, b]) => mine.has(a) && mine.has(b));
  });
}

/** Blocks of the hall a walker can reach from block `from`, through doors and open edges. */
function reachFrom(walls: Record<string, WallKind>, from: string) {
  const hall = hallOf(walls);
  const seen = new Set<string>();
  if (!hall.has(from)) return seen;
  seen.add(from);
  const queue = [from];
  while (queue.length) {
    const [i, j] = queue.pop()!.split(',').map(Number);
    const steps: [number, number, string][] = [
      [i + 1, j, `v${i + 1},${j}`],
      [i - 1, j, `v${i},${j}`],
      [i, j + 1, `h${i},${j + 1}`],
      [i, j - 1, `h${i},${j}`],
    ];
    for (const [ni, nj, ek] of steps) {
      const k = blockKey(ni, nj);
      const w = walls[ek];
      if (!hall.has(k) || seen.has(k) || (w && w !== 'door')) continue;
      seen.add(k);
      queue.push(k);
    }
  }
  return seen;
}

/** Blocks where equipment stands or a worker is. */
function usedBlocks(s: GameState) {
  const out = new Set<string>();
  for (const w of s.workers) out.add(blockKey(...blockOf(Math.round(w.x), Math.round(w.y))));
  for (const st of s.stations) for (const [x, y] of tilesOf(st.kind, st.x, st.y, st.rot, st.item).body) out.add(blockKey(...blockOf(x, y)));
  return out;
}

/** Would every worker still reach all the equipment and each other with these walls? */
function staysTogether(s: GameState, walls: Record<string, WallKind>) {
  const used = [...usedBlocks(s)];
  if (!used.length) return true;
  const seen = reachFrom(walls, used[0]);
  return used.every((k) => seen.has(k));
}

/**
 * Can the workers walk to this tile? A part closed in by walls with no door to the rest is hall, but nobody
 * gets there: equipment cannot go in until a wall between is taken down or a door is put in.
 */
export function reachable(s: GameState, x: number, y: number) {
  const w = s.workers[0];
  if (!w) return inside(s, x, y);
  const from = blockKey(...blockOf(Math.round(w.x), Math.round(w.y)));
  return reachFrom(s.walls, from).has(blockKey(...blockOf(x, y)));
}

/** Why this wall piece cannot go on this edge, or null if it can. */
export function wallBlocker(s: GameState, e: Edge, kind: WallKind): string | null {
  if (!onPlot(e)) return 'за пределами участка';
  const k = edgeKey(e);
  if (s.walls[k] === kind) return 'здесь уже стоит такая';
  if (showcaseOn(s, e)) return 'здесь окно выдачи';
  if (s.coins < WALL_DEFS[kind].cost) return `не хватает ${WALL_DEFS[kind].cost - s.coins} мон.`;
  const st = stationAcross(s, e);
  if (st) return `мешает: ${stationName(st).toLowerCase()}`;
  if (kind !== 'door' && !staysTogether(s, { ...s.walls, [k]: kind })) return 'отрежет оборудование: нужна дверь';
  return null;
}

/** Put a wall, a door or a window on an edge (in place of what stood there). */
export function placeWall(s: GameState, e: Edge, kind: WallKind) {
  if (wallBlocker(s, e, kind) !== null) return false;
  s.coins -= WALL_DEFS[kind].cost;
  s.walls = { ...s.walls, [edgeKey(e)]: kind };
  log(s, `Построено: ${WALL_DEFS[kind].name.toLowerCase()}.`);
  return true;
}

/** Why the wall on this edge cannot be taken down, or null if it can. */
export function removeWallBlocker(s: GameState, e: Edge): string | null {
  const k = edgeKey(e);
  if (!s.walls[k]) return 'здесь нет стены';
  if (showcaseOn(s, e)) return 'здесь окно выдачи: сначала перенесите его';
  const rest = { ...s.walls };
  delete rest[k];
  const was = hallOf(s.walls);
  const now = hallOf(rest);
  if (now.size === 0) return 'кузня останется без стен';
  const lost = (x: number, y: number) => {
    const [i, j] = blockOf(x, y);
    return was.has(blockKey(i, j)) && !now.has(blockKey(i, j));
  };
  for (const st of s.stations) {
    const t = tilesOf(st.kind, st.x, st.y, st.rot, st.item);
    if (t.body.some(([x, y]) => lost(x, y))) return `за стеной окажется ${stationName(st).toLowerCase()}`;
  }
  // a worker's position is in tiles with tile centres on whole numbers
  if (s.workers.some((w) => lost(Math.round(w.x), Math.round(w.y)))) return 'за стеной окажется работник';
  return null;
}

/** Take a wall down; REFUND of its price comes back. */
export function removeWall(s: GameState, e: Edge) {
  if (removeWallBlocker(s, e) !== null) return false;
  const k = edgeKey(e);
  const back = Math.floor(WALL_DEFS[s.walls[k]].cost * REFUND);
  const rest = { ...s.walls };
  delete rest[k];
  s.walls = rest;
  s.coins += back;
  log(s, `Стена снесена, +${back} монет.`);
  return true;
}

/**
 * Saves from before walls: the hall of a new game around the old one, which was two tiles narrower;
 * the pickup window moves to the new right wall, on the same row.
 */
export function giveWalls(s: GameState) {
  if (s.walls) return;
  s.walls = defaultWalls();
  for (const st of s.stations) if (st.kind === 'showcase' && st.x === SHOWCASE_SPOT.x - 2 && (st.rot ?? 0) === SHOWCASE_SPOT.rot) st.x = SHOWCASE_SPOT.x;
}
