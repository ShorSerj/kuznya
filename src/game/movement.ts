// How smiths walk around the workshop: around equipment and around each other.
// Each tile is split into 2×2 small cells (the dashed half-tile lines of the
// placement grid) and a walking smith takes one small cell, so two can pass each
// other inside one tile. Two smiths never stand in, or walk through, the same cell.
//
// Positions stay in tile coordinates (x = tile column, its centre). Inside this
// file they are turned into cell coordinates: cell c of a row has its centre at
// tile x = (c - 0.5) / 2, so tile t holds cells 2t and 2t+1.
//
// A smith "touches" every cell his position overlaps: one cell when he stands
// on its centre, two (or four, on a diagonal) while he steps between cells, and
// the whole tile (four cells) while he stands centred on it at a station or a
// seat. A step may start only when no other smith touches the cells it covers. A smith who is stuck
// first re-plans around the others; a stuck smith that stands idle is asked to
// step aside; two smiths facing each other let the one with the larger id yield.

import { GRID_H, GRID_W, isSeat } from './data';
import { standSpot, tilesOf } from './state/layout';
import { blockOf, hallOf, passable } from './state/walls';
import type { GameState, Station, Worker } from './state/types';
import { walkFactor } from './state/workers';

export const WALK_SPEED = 3; // tiles per second
/** Seconds stuck behind someone before planning a route around him. */
const REPLAN_AFTER = 0.4;
/** Seconds stuck before giving way to anyone, to break rare three-way jams. */
const GIVE_WAY_AFTER = 2.5;
/** Seconds to stand still after stepping aside, so the other smith gets by. */
const PAUSE_AFTER_YIELD = 0.8;
const EPS = 1e-6;

type P = { x: number; y: number };
const key = (x: number, y: number) => `${x},${y}`;
const isInt = (v: number) => Math.abs(v - Math.round(v)) < EPS;
/** Tile coordinate -> cell coordinate, and back. */
const toCell = (p: P): P => ({ x: 2 * p.x + 0.5, y: 2 * p.y + 0.5 });
const toTile = (c: P): P => ({ x: (c.x - 0.5) / 2, y: (c.y - 0.5) / 2 });
/** Cell coordinates rounded off float noise (a cell centre is a whole number). */
const roundCell = (c: P): P => ({ x: Math.round(c.x), y: Math.round(c.y) });
const onCell = (p: P) => {
  const c = toCell(p);
  return isInt(c.x) && isInt(c.y);
};
const span = (v: number) => (isInt(v) ? [Math.round(v)] : [Math.floor(v), Math.ceil(v)]);

/** Cells a position (tile coordinates) overlaps. */
function touched(p: P): string[] {
  const c = toCell(p);
  const out: string[] = [];
  for (const x of span(c.x)) for (const y of span(c.y)) out.push(key(x, y));
  return out;
}

/** Every cell covered while moving from a to b (tile coordinates, one cell step at most). */
function sweep(ta: P, tb: P): string[] {
  const a = toCell(ta);
  const b = toCell(tb);
  const xs = [a.x, b.x].flatMap(span);
  const ys = [a.y, b.y].flatMap(span);
  const out = new Set<string>();
  for (let x = Math.min(...xs); x <= Math.max(...xs); x++)
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++) out.add(key(x, y));
  return [...out];
}

/** Tiles nobody walks: under equipment bodies, and outside the hall's walls. */
function bodyTiles(s: GameState) {
  const set = new Set<string>();
  const hall = hallOf(s.walls);
  for (let y = 0; y < GRID_H; y++)
    for (let x = 0; x < GRID_W; x++) {
      const [i, j] = blockOf(x, y);
      if (y < 1 || !hall.has(`${i},${j}`)) set.add(key(x, y));
    }
  // a seat's tile can be walked: its front half is the gap where a worker sits down
  for (const st of s.stations) if (!isSeat(st.kind)) for (const [x, y] of tilesOf(st.kind, st.x, st.y, st.rot, st.item).body) set.add(key(x, y));
  return set;
}

/** Tiles on the work side of equipment, where smiths stand to work. */
function frontTiles(s: GameState) {
  const set = new Set<string>();
  for (const st of s.stations) {
    const t = tilesOf(st.kind, st.x, st.y, st.rot, st.item);
    // seats count as work tiles: walked through only when needed, never waited on
    for (const [x, y] of isSeat(st.kind) ? t.body : t.front) set.add(key(x, y));
  }
  return set;
}

/** Floor tile: inside the room, below the back wall, not under equipment. */
function floor(x: number, y: number, bodies: Set<string>) {
  return x >= 0 && x < GRID_W && y >= 1 && y < GRID_H && !bodies.has(key(x, y));
}

const tileOf = (cx: number, cy: number): P => ({ x: Math.floor(cx / 2), y: Math.floor(cy / 2) });
const tileKey = (cx: number, cy: number) => key(Math.floor(cx / 2), Math.floor(cy / 2));

/** Floor cell: a small cell of a floor tile. */
function floorCell(cx: number, cy: number, bodies: Set<string>) {
  const t = tileOf(cx, cy);
  return floor(t.x, t.y, bodies);
}

/**
 * Can a walker step from cell a to cell b (side by side or diagonal)? Inside a tile always; across a tile edge
 * unless a wall or a window stands on it. A diagonal step must clear both corners.
 */
function crossOk(s: GameState, ax: number, ay: number, bx: number, by: number): boolean {
  if (ax !== bx && ay !== by) return crossOk(s, ax, ay, bx, ay) && crossOk(s, bx, ay, bx, by) && crossOk(s, ax, ay, ax, by) && crossOk(s, ax, by, bx, by);
  const a = tileOf(ax, ay);
  const b = tileOf(bx, by);
  return (a.x === b.x && a.y === b.y) || passable(s, a.x, a.y, b.x, b.y);
}

/** Cell -> the other smith touching it. */
function othersMap(s: GameState, me: Worker) {
  const map = new Map<string, Worker>();
  for (const o of s.workers) {
    if (o === me) continue;
    for (const k of touched(o)) map.set(k, o);
    if (o.seg) for (const k of touched(o.seg)) map.set(k, o);
  }
  return map;
}

const DIRS: P[] = [
  { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 },
  { x: 1, y: 1 }, { x: 1, y: -1 }, { x: -1, y: 1 }, { x: -1, y: -1 },
];

/** Back from a cell key to tile coordinates. */
function routeTo(prev: Map<string, string>, start: string, k: string): P[] {
  const path: P[] = [];
  while (k !== start) {
    const [x, y] = k.split(',').map(Number);
    path.unshift(toTile({ x, y }));
    k = prev.get(k)!;
  }
  return path;
}

/**
 * A* on the cell grid, 8 directions, no cutting corners of equipment.
 * `from`/`to` are cells; the route comes back in tile coordinates.
 * Other smiths' cells: 'hard' never enters them, 'soft' only pays extra.
 */
function findPath(s: GameState, me: Worker, from: P, to: P, mode: 'hard' | 'soft' | 'none'): P[] | null {
  const bodies = bodyTiles(s);
  const others = othersMap(s, me);
  const goal = key(to.x, to.y);
  const open: { k: string; x: number; y: number; f: number }[] = [];
  const g = new Map<string, number>();
  const prev = new Map<string, string>();
  const h = (x: number, y: number) => {
    const dx = Math.abs(x - to.x);
    const dy = Math.abs(y - to.y);
    return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
  };
  const start = key(from.x, from.y);
  g.set(start, 0);
  open.push({ k: start, x: from.x, y: from.y, f: h(from.x, from.y) });
  const closed = new Set<string>();
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
    const cur = open.splice(bi, 1)[0];
    if (closed.has(cur.k)) continue;
    closed.add(cur.k);
    if (cur.k === goal) return routeTo(prev, start, goal);
    const gc = g.get(cur.k)!;
    for (const d of DIRS) {
      const nx = cur.x + d.x;
      const ny = cur.y + d.y;
      const nk = key(nx, ny);
      if (closed.has(nk)) continue;
      if (!floorCell(nx, ny, bodies) && nk !== goal) continue;
      if (d.x !== 0 && d.y !== 0 && (!floorCell(cur.x + d.x, cur.y, bodies) || !floorCell(cur.x, cur.y + d.y, bodies))) continue;
      if (!crossOk(s, cur.x, cur.y, nx, ny)) continue;
      let cost = d.x !== 0 && d.y !== 0 ? Math.SQRT2 : 1;
      if (mode !== 'none' && others.has(nk)) {
        if (mode === 'hard' && nk !== goal) continue;
        cost += 6;
      }
      // a diagonal step sweeps both corner cells (tryStep): someone standing in one of them blocks it too, so
      // plan around him, or the smith keeps trying the same blocked step beside a smith at work
      if (mode !== 'none' && d.x !== 0 && d.y !== 0) {
        const corner = others.has(key(cur.x + d.x, cur.y)) || others.has(key(cur.x, cur.y + d.y));
        if (corner) {
          if (mode === 'hard') continue;
          cost += 6;
        }
      }
      const ng = gc + cost;
      if (ng < (g.get(nk) ?? Infinity)) {
        g.set(nk, ng);
        prev.set(nk, cur.k);
        open.push({ k: nk, x: nx, y: ny, f: ng + h(nx, ny) });
      }
    }
  }
  return null;
}

/** Move along the current step. Returns true when the step is finished. */
function advance(w: Worker, dt: number) {
  const to = w.seg!;
  const dx = to.x - w.x;
  const dy = to.y - w.y;
  const d = Math.hypot(dx, dy);
  const len = WALK_SPEED * walkFactor(w) * dt;
  if (d <= len + EPS) {
    w.x = to.x;
    w.y = to.y;
    w.seg = null;
    return true;
  }
  w.x += (dx / d) * len;
  w.y += (dy / d) * len;
  return false;
}

/** Start a step to `to` (tile coordinates) if nobody else is in the way; returns the smith in the way. */
function tryStep(s: GameState, w: Worker, to: P, dt: number): Worker | null {
  const others = othersMap(s, w);
  const mine = new Set(touched(w));
  for (const k of sweep(w, to)) {
    if (mine.has(k)) continue; // already ours (also lets two smiths stuck together part)
    const o = others.get(k);
    if (o) return o;
  }
  w.seg = { x: to.x, y: to.y };
  advance(w, dt);
  return null;
}

/**
 * Route to the nearest cell out of the way: off `avoid` (cells of the other
 * smith's route), through cells nobody stands in, preferring cells not in front
 * of equipment. Null when there is nowhere to go.
 */
function retreatPath(s: GameState, w: Worker, avoid: Set<string>): P[] | null {
  const bodies = bodyTiles(s);
  const fronts = frontTiles(s);
  const others = othersMap(s, w);
  const start = roundCell(toCell(w));
  const sk = key(start.x, start.y);
  const prev = new Map<string, string>([[sk, '']]);
  const queue: P[] = [start];
  let fallback: string | null = null;
  while (queue.length) {
    const p = queue.shift()!;
    const pk = key(p.x, p.y);
    if (pk !== sk && !avoid.has(pk)) {
      if (!fronts.has(tileKey(p.x, p.y))) return routeTo(prev, sk, pk);
      fallback ??= pk;
    }
    for (const d of DIRS.slice(0, 4)) {
      const n = { x: p.x + d.x, y: p.y + d.y };
      const nk = key(n.x, n.y);
      if (prev.has(nk) || !floorCell(n.x, n.y, bodies) || others.has(nk) || !crossOk(s, p.x, p.y, n.x, n.y)) continue;
      prev.set(nk, pk);
      queue.push(n);
    }
  }
  return fallback ? routeTo(prev, sk, fallback) : null;
}

/** Cells the other smith takes next: where he is, his step and his route. */
function routeOf(o: Worker): Set<string> {
  return new Set([o, ...(o.seg ? [o.seg] : []), ...(o.path ?? [])].flatMap(touched));
}

/** Step off someone's route; returns false if there is nowhere to go. */
function makeWay(s: GameState, w: Worker, avoid: Set<string>) {
  const back = retreatPath(s, w, avoid);
  if (!back || !back.length) return false;
  w.detour = back;
  w.path = undefined;
  w.waitT = 0;
  w.blockedBy = null;
  return true;
}

/** Follow a detour; returns true while it is not over. */
function followDetour(s: GameState, w: Worker, dt: number) {
  if (!w.detour) return false;
  if (!w.detour.length) {
    w.detour = undefined;
    w.pauseT = PAUSE_AFTER_YIELD;
    return true;
  }
  if (tryStep(s, w, w.detour[0], dt)) {
    w.detour = undefined; // someone in the way here too: back to normal walking
    return false;
  }
  w.detour.shift();
  return true;
}

/**
 * Cell centre to step onto when between cells (e.g. leaving a station, where he
 * stands centred on the tile): one he overlaps, the nearest to where he goes.
 */
function snapCell(s: GameState, w: Worker, toward: P): P {
  const bodies = bodyTiles(s);
  const c = toCell(w);
  const t = toCell(toward);
  const cands: P[] = [];
  for (const x of span(c.x)) for (const y of span(c.y)) cands.push({ x, y });
  const d = (p: P) => Math.hypot(p.x - c.x, p.y - c.y) * 100 + Math.hypot(p.x - t.x, p.y - t.y);
  cands.sort((a, b) => d(a) - d(b));
  return toTile(cands.find((p) => floorCell(p.x, p.y, bodies)) ?? cands[0]);
}

/** Who gives way in a jam: a smith without a job, then the larger id. */
function yields(w: Worker, by: Worker) {
  const busy = (x: Worker) => (x.jobId !== null ? 1 : 0);
  return busy(w) !== busy(by) ? busy(w) < busy(by) : w.id > by.id;
}

function stuck(s: GameState, w: Worker, by: Worker, dt: number) {
  w.waitT = (w.waitT ?? 0) + dt;
  w.blockedBy = by.id;
  // someone standing about (not at work) is asked to step aside
  const standing = !by.seg && !by.detour && (by.state === 'idle' || by.state === 'waiting' || by.state === 'resting');
  if (standing) by.yieldFor = w.id;
  // head-on that re-planning did not solve, or a long jam: get off his route
  // (if the one who should give way is in a dead end, the other one does)
  const headOn = by.blockedBy === w.id && w.waitT > (yields(w, by) ? REPLAN_AFTER / 2 : REPLAN_AFTER * 2);
  if (headOn || w.waitT > GIVE_WAY_AFTER) makeWay(s, w, routeOf(by));
}

/** The cell to walk to before the last slide onto `to`: one of the cells it overlaps, nearest to `cur`. */
function goalCell(s: GameState, w: Worker, to: P, cur: P): P {
  const t = toCell(to);
  const cands: P[] = [];
  for (const x of span(t.x)) for (const y of span(t.y)) cands.push({ x, y });
  if (w.goal) {
    const kept = cands.find((c) => key(c.x, c.y) === w.goal);
    if (kept) return kept;
  }
  const bodies = bodyTiles(s);
  const ok = cands.filter((c) => floorCell(c.x, c.y, bodies));
  const list = ok.length ? ok : cands;
  list.sort((a, b) => Math.hypot(a.x - cur.x, a.y - cur.y) - Math.hypot(b.x - cur.x, b.y - cur.y));
  return list[0];
}

/**
 * Walk one tick toward `to` (tile coordinates: a tile centre at a station or a
 * seat, between two tiles at a two-tile station, a cell centre when idle).
 * Returns true once the smith stands there.
 */
export function walkTo(s: GameState, w: Worker, to: P, dt: number): boolean {
  if (w.seg) {
    if (!advance(w, dt)) return false;
  }
  if (followDetour(s, w, dt)) return false;
  if ((w.pauseT ?? 0) > 0) {
    w.pauseT! -= dt;
    return false;
  }
  if (Math.abs(w.x - to.x) < EPS && Math.abs(w.y - to.y) < EPS) {
    w.x = to.x;
    w.y = to.y;
    w.path = undefined;
    w.waitT = 0;
    w.blockedBy = null;
    return true;
  }
  if (!onCell(w)) {
    // between cells: first step onto a cell we already overlap (or straight on, when the goal is in reach)
    const t = sweep(w, to).every((k) => touched(w).includes(k) || touched(to).includes(k)) &&
      Math.hypot(to.x - w.x, to.y - w.y) <= 0.75 ? to : snapCell(s, w, to);
    const by = tryStep(s, w, t, dt);
    if (by) stuck(s, w, by, dt);
    return false;
  }
  const cur = roundCell(toCell(w));
  const gc = goalCell(s, w, to, cur);
  let next: P;
  if (cur.x === gc.x && cur.y === gc.y) {
    next = to; // the last slide from a cell to the tile centre (or between two tiles)
  } else {
    const goal = key(gc.x, gc.y);
    const first = w.path?.length ? toCell(w.path[0]) : null;
    const fresh = first && onCell(w.path![0]) && w.goal === goal &&
      Math.max(Math.abs(Math.round(first.x) - cur.x), Math.abs(Math.round(first.y) - cur.y)) === 1;
    // re-plan around the others each time we have been stuck another REPLAN_AFTER
    const wt = w.waitT ?? 0;
    const replan = wt > REPLAN_AFTER && Math.floor(wt / REPLAN_AFTER) !== Math.floor((wt - dt) / REPLAN_AFTER);
    if (!fresh || replan) {
      w.path =
        (replan ? findPath(s, w, cur, gc, 'hard') : null) ??
        findPath(s, w, cur, gc, 'soft') ??
        findPath(s, w, cur, gc, 'none') ?? undefined;
      w.goal = goal;
    }
    if (!w.path || !w.path.length) {
      // walled in by equipment: walk straight, as before
      const dx = Math.sign(gc.x - cur.x);
      const dy = Math.sign(gc.y - cur.y);
      // but never through a wall: with no way round, he waits
      if (!crossOk(s, cur.x, cur.y, cur.x + dx, cur.y + dy)) return false;
      w.path = [toTile({ x: cur.x + dx, y: cur.y + dy })];
    }
    next = w.path[0];
  }
  const by = tryStep(s, w, next, dt);
  if (by) {
    stuck(s, w, by, dt);
    return false;
  }
  if (w.path && w.path[0] === next) w.path.shift();
  w.waitT = 0;
  w.blockedBy = null;
  return false;
}

/**
 * A smith asked to step aside does so, if he is only standing about.
 * Returns true while the smith is busy with that (or still finishing a step).
 */
export function giveWay(s: GameState, w: Worker, dt: number): boolean {
  if (w.seg) return !advance(w, dt);
  if (w.detour) return followDetour(s, w, dt);
  if (w.yieldFor == null) return false;
  const asker = s.workers.find((o) => o.id === w.yieldFor);
  w.yieldFor = null;
  if (!asker || (w.state !== 'idle' && w.state !== 'waiting' && w.state !== 'resting')) return false;
  if (!makeWay(s, w, routeOf(asker))) return false;
  w.idleAt = null;
  return followDetour(s, w, dt);
}

/**
 * Where an idle smith waits (a cell centre, tile coordinates): near the
 * storage, off the tiles in front of equipment, and not where another smith
 * stands or is heading.
 */
export function idleSpot(s: GameState, w: Worker, home: Station | undefined, stayAnywhere = false): P | null {
  if (!home) return null;
  const bodies = bodyTiles(s);
  const fronts = frontTiles(s);
  const others = othersMap(s, w);
  const claimed = new Set(s.workers.filter((o) => o !== w && o.idleAt).flatMap((o) => touched(o.idleAt!)));
  const ok = (x: number, y: number) =>
    floorCell(x, y, bodies) && !fronts.has(tileKey(x, y)) && !others.has(key(x, y)) && !claimed.has(key(x, y));
  const origin = roundCell({ x: Math.floor(toCell(standSpot(home)).x + EPS), y: Math.floor(toCell(standSpot(home)).y + EPS) });
  // keep the current spot if it is still a good one
  if (w.idleAt && onCell(w.idleAt)) {
    const c = roundCell(toCell(w.idleAt));
    if (ok(c.x, c.y)) return w.idleAt;
  }
  if (onCell(w)) {
    const c = roundCell(toCell(w));
    if (ok(c.x, c.y) && (stayAnywhere || Math.hypot(c.x - origin.x, c.y - origin.y) <= 6)) {
      return (w.idleAt = toTile(c));
    }
  }
  // breadth-first from the storage
  const p = nearestCell(s, origin, ok);
  return p ? (w.idleAt = toTile(p)) : null;
}

/** Breadth-first over the room's cells from `start` to the first one that is `ok`. */
function nearestCell(s: GameState, start: P, ok: (x: number, y: number) => boolean): P | null {
  const seen = new Set([key(start.x, start.y)]);
  const queue: P[] = [start];
  while (queue.length) {
    const p = queue.shift()!;
    if (ok(p.x, p.y)) return p;
    for (const d of DIRS.slice(0, 4)) {
      const n = { x: p.x + d.x, y: p.y + d.y };
      const k = key(n.x, n.y);
      if (seen.has(k) || n.x < 0 || n.x >= 2 * GRID_W || n.y < 2 || n.y >= 2 * GRID_H || !crossOk(s, p.x, p.y, n.x, n.y)) continue;
      seen.add(k);
      queue.push(n);
    }
  }
  return null;
}

/** A free floor cell for a new smith (tile coordinates of its centre), nearest to `near`. */
export function freeTile(s: GameState, near: P): P {
  const bodies = bodyTiles(s);
  const taken = new Set(s.workers.flatMap((o) => touched(o)));
  const c = toCell(near);
  const start = { x: Math.floor(c.x + EPS), y: Math.floor(c.y + EPS) };
  const p = nearestCell(s, start, (x, y) => floorCell(x, y, bodies) && !taken.has(key(x, y)));
  return toTile(p ?? start);
}

/**
 * A free floor cell (tile coordinates of its centre) right beside the cells `p` takes, the nearest
 * to `w`: where a helper stands to hand a smith his materials, or to reach a station or chest
 * someone else stands at.
 */
export function besideSpot(s: GameState, w: Worker, p: P): P | null {
  const bodies = bodyTiles(s);
  const taken = new Set(s.workers.filter((o) => o !== w).flatMap((o) => touched(o)));
  const own = touched(p);
  const at = toCell(w);
  let best: P | null = null;
  let bestD = Infinity;
  for (const k of own) {
    const [cx, cy] = k.split(',').map(Number);
    for (const d of DIRS) {
      const n = { x: cx + d.x, y: cy + d.y };
      const nk = key(n.x, n.y);
      if (own.includes(nk) || !floorCell(n.x, n.y, bodies) || taken.has(nk)) continue;
      const dist = Math.hypot(n.x - at.x, n.y - at.y);
      if (dist < bestD) {
        bestD = dist;
        best = n;
      }
    }
  }
  return best && toTile(best);
}

/** Is someone other than `w` standing on (or stepping onto) a cell that standing at `p` takes? */
export function tileTaken(s: GameState, w: Worker, p: P) {
  const want = new Set(touched(p));
  return s.workers.some((o) => o !== w && [o, ...(o.seg ? [o.seg] : [])].some((q) => touched(q).some((k) => want.has(k))));
}

/** Standing on a cell centre, not between cells. */
export const standsOnCell = (p: P) => onCell(p);
