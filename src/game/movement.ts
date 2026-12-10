// How smiths walk around the workshop: on the tile grid, around equipment and
// around each other. Two smiths never stand on, or walk through, the same tile.
//
// A smith "touches" every tile his position overlaps: one tile when he stands
// on it, two (or four, on a diagonal) while he steps between tiles, and both
// front tiles while he stands centred at a two-tile station. A step may start
// only when no other smith touches the tiles it covers. A smith who is stuck
// first re-plans around the others; a stuck smith that stands idle is asked to
// step aside; two smiths facing each other let the one with the larger id yield.

import { GRID_H, GRID_W, isSeat } from './data';
import { standSpot, tilesOf } from './state/layout';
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

/** Tiles a position overlaps. */
function touched(p: P): string[] {
  const xs = isInt(p.x) ? [Math.round(p.x)] : [Math.floor(p.x), Math.ceil(p.x)];
  const ys = isInt(p.y) ? [Math.round(p.y)] : [Math.floor(p.y), Math.ceil(p.y)];
  const out: string[] = [];
  for (const x of xs) for (const y of ys) out.push(key(x, y));
  return out;
}

/** Every tile covered while moving from a to b (one grid step at most). */
function sweep(a: P, b: P): string[] {
  const xs = [a.x, b.x].flatMap((v) => (isInt(v) ? [Math.round(v)] : [Math.floor(v), Math.ceil(v)]));
  const ys = [a.y, b.y].flatMap((v) => (isInt(v) ? [Math.round(v)] : [Math.floor(v), Math.ceil(v)]));
  const out = new Set<string>();
  for (let x = Math.min(...xs); x <= Math.max(...xs); x++)
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++) out.add(key(x, y));
  return [...out];
}

/** Tiles covered by equipment bodies. */
function bodyTiles(s: GameState) {
  const set = new Set<string>();
  // a seat's tile can be walked: its front half is the gap where a worker sits down
  for (const st of s.stations) if (!isSeat(st.kind)) for (const [x, y] of tilesOf(st.kind, st.x, st.y, st.rot).body) set.add(key(x, y));
  return set;
}

/** Tiles on the work side of equipment, where smiths stand to work. */
function frontTiles(s: GameState) {
  const set = new Set<string>();
  for (const st of s.stations) {
    const t = tilesOf(st.kind, st.x, st.y, st.rot);
    // seats count as work tiles: walked through only when needed, never waited on
    for (const [x, y] of isSeat(st.kind) ? t.body : t.front) set.add(key(x, y));
  }
  return set;
}

/** Floor tile: inside the room, below the back wall, not under equipment. */
function floor(x: number, y: number, bodies: Set<string>) {
  return x >= 0 && x < GRID_W && y >= 1 && y < GRID_H && !bodies.has(key(x, y));
}

/** Tile -> the other smith touching it. */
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

/**
 * A* on the floor grid, 8 directions, no cutting corners of equipment.
 * `avoid`: tiles of other smiths. 'hard' never enters them, 'soft' only pays extra.
 */
function findPath(s: GameState, me: Worker, from: P, to: P, mode: 'hard' | 'soft' | 'none'): P[] | null {
  const bodies = bodyTiles(s);
  const others = othersMap(s, me);
  const goal = key(to.x, to.y);
  const blockedBySmith = (x: number, y: number) => {
    const o = others.get(key(x, y));
    return o !== undefined;
  };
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
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
    const cur = open.splice(bi, 1)[0];
    if (cur.k === goal) {
      const path: P[] = [];
      let k: string | undefined = goal;
      while (k && k !== start) {
        const [x, y] = k.split(',').map(Number);
        path.unshift({ x, y });
        k = prev.get(k);
      }
      return path;
    }
    const gc = g.get(cur.k)!;
    for (const d of DIRS) {
      const nx = cur.x + d.x;
      const ny = cur.y + d.y;
      const nk = key(nx, ny);
      if (!floor(nx, ny, bodies) && nk !== goal) continue;
      if (d.x !== 0 && d.y !== 0 && (!floor(cur.x + d.x, cur.y, bodies) || !floor(cur.x, cur.y + d.y, bodies))) continue;
      let cost = d.x !== 0 && d.y !== 0 ? Math.SQRT2 : 1;
      if (mode !== 'none' && blockedBySmith(nx, ny)) {
        if (mode === 'hard' && nk !== goal) continue;
        cost += 6;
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

/** Start a step to `to` if nobody else is in the way; returns the smith in the way. */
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
 * Route to the nearest tile out of the way: off `avoid` (the other smith's
 * route), through tiles nobody stands on, preferring tiles not in front of
 * equipment. Null when there is nowhere to go.
 */
function retreatPath(s: GameState, w: Worker, avoid: P[]): P[] | null {
  const bodies = bodyTiles(s);
  const fronts = frontTiles(s);
  const others = othersMap(s, w);
  const bad = new Set(avoid.map((p) => key(p.x, p.y)));
  const start = { x: Math.round(w.x), y: Math.round(w.y) };
  const sk = key(start.x, start.y);
  const prev = new Map<string, string>([[sk, '']]);
  const queue: P[] = [start];
  let fallback: string | null = null;
  const route = (k: string) => {
    const path: P[] = [];
    while (k !== sk) {
      const [x, y] = k.split(',').map(Number);
      path.unshift({ x, y });
      k = prev.get(k)!;
    }
    return path;
  };
  while (queue.length) {
    const p = queue.shift()!;
    const pk = key(p.x, p.y);
    if (pk !== sk && !bad.has(pk)) {
      if (!fronts.has(pk)) return route(pk);
      fallback ??= pk;
    }
    for (const d of DIRS.slice(0, 4)) {
      const n = { x: p.x + d.x, y: p.y + d.y };
      const nk = key(n.x, n.y);
      if (prev.has(nk) || !floor(n.x, n.y, bodies) || others.has(nk)) continue;
      prev.set(nk, pk);
      queue.push(n);
    }
  }
  return fallback ? route(fallback) : null;
}

/** Where the other smith is going next: his step and route. */
function routeOf(o: Worker): P[] {
  return [{ x: Math.round(o.x), y: Math.round(o.y) }, ...(o.seg ? [o.seg] : []), ...(o.path ?? [])];
}

/** Step off someone's route; returns false if there is nowhere to go. */
function makeWay(s: GameState, w: Worker, avoid: P[]) {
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

/** Nearest grid tile to stand on when off the grid (e.g. leaving a two-tile station). */
function snapTile(s: GameState, w: Worker): P {
  const bodies = bodyTiles(s);
  const cands = [
    { x: Math.floor(w.x), y: Math.floor(w.y) }, { x: Math.ceil(w.x), y: Math.floor(w.y) },
    { x: Math.floor(w.x), y: Math.ceil(w.y) }, { x: Math.ceil(w.x), y: Math.ceil(w.y) },
  ];
  cands.sort((a, b) => Math.hypot(a.x - w.x, a.y - w.y) - Math.hypot(b.x - w.x, b.y - w.y));
  return cands.find((p) => floor(p.x, p.y, bodies)) ?? cands[0];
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

/**
 * Walk one tick toward `to` (may be between tiles, e.g. centred at a forge).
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
  if (!isInt(w.x) || !isInt(w.y)) {
    // off the grid: first step onto a tile we already overlap
    const t = snapTile(s, w);
    const by = tryStep(s, w, t, dt);
    if (by) stuck(s, w, by, dt);
    return false;
  }
  const cur = { x: Math.round(w.x), y: Math.round(w.y) };
  const tile = { x: Math.floor(to.x + EPS), y: Math.floor(to.y + EPS) };
  let next: P;
  if (cur.x === tile.x && cur.y === tile.y) {
    next = to; // the last half-tile slide to a two-tile station
  } else {
    const goal = key(tile.x, tile.y);
    const fresh = w.path && w.path.length && w.goal === goal &&
      Math.max(Math.abs(w.path[0].x - cur.x), Math.abs(w.path[0].y - cur.y)) === 1;
    // re-plan around the others each time we have been stuck another REPLAN_AFTER
    const wt = w.waitT ?? 0;
    const replan = wt > REPLAN_AFTER && Math.floor(wt / REPLAN_AFTER) !== Math.floor((wt - dt) / REPLAN_AFTER);
    if (!fresh || replan) {
      w.path =
        (replan ? findPath(s, w, cur, tile, 'hard') : null) ??
        findPath(s, w, cur, tile, 'soft') ??
        findPath(s, w, cur, tile, 'none') ?? undefined;
      w.goal = goal;
    }
    if (!w.path || !w.path.length) {
      // walled in by equipment: walk straight, as before
      const dx = Math.sign(tile.x - cur.x);
      const dy = Math.sign(tile.y - cur.y);
      w.path = [{ x: cur.x + dx, y: cur.y + dy }];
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
 * Where an idle smith waits: near the storage, off the tiles in front of
 * equipment, and not where another smith stands or is heading.
 */
export function idleSpot(s: GameState, w: Worker, home: Station | undefined, stayAnywhere = false): P | null {
  if (!home) return null;
  const bodies = bodyTiles(s);
  const fronts = frontTiles(s);
  const others = othersMap(s, w);
  const claimed = new Set(
    s.workers.filter((o) => o !== w && o.idleAt).map((o) => key(o.idleAt!.x, o.idleAt!.y)),
  );
  const ok = (x: number, y: number) =>
    floor(x, y, bodies) && !fronts.has(key(x, y)) && !others.has(key(x, y)) && !claimed.has(key(x, y));
  const hs = standSpot(home);
  const origin = { x: Math.floor(hs.x + EPS), y: Math.floor(hs.y + EPS) };
  // keep the current spot if it is still a good one
  if (w.idleAt && ok(w.idleAt.x, w.idleAt.y)) return w.idleAt;
  const cx = Math.round(w.x);
  const cy = Math.round(w.y);
  if (isInt(w.x) && isInt(w.y) && ok(cx, cy) && (stayAnywhere || Math.hypot(cx - origin.x, cy - origin.y) <= 3)) {
    return (w.idleAt = { x: cx, y: cy });
  }
  // breadth-first from the storage
  const seen = new Set([key(origin.x, origin.y)]);
  const queue: P[] = [origin];
  while (queue.length) {
    const p = queue.shift()!;
    if (ok(p.x, p.y)) return (w.idleAt = p);
    for (const d of DIRS.slice(0, 4)) {
      const n = { x: p.x + d.x, y: p.y + d.y };
      const k = key(n.x, n.y);
      if (seen.has(k) || n.x < 0 || n.x >= GRID_W || n.y < 1 || n.y >= GRID_H) continue;
      seen.add(k);
      queue.push(n);
    }
  }
  return null;
}

/** A free floor tile for a new smith, nearest to `near`. */
export function freeTile(s: GameState, near: P): P {
  const bodies = bodyTiles(s);
  const taken = new Set(s.workers.flatMap((o) => touched(o)));
  const start = { x: Math.round(near.x), y: Math.round(near.y) };
  const seen = new Set([key(start.x, start.y)]);
  const queue: P[] = [start];
  while (queue.length) {
    const p = queue.shift()!;
    if (floor(p.x, p.y, bodies) && !taken.has(key(p.x, p.y))) return p;
    for (const d of DIRS.slice(0, 4)) {
      const n = { x: p.x + d.x, y: p.y + d.y };
      const k = key(n.x, n.y);
      if (seen.has(k) || n.x < 0 || n.x >= GRID_W || n.y < 1 || n.y >= GRID_H) continue;
      seen.add(k);
      queue.push(n);
    }
  }
  return start;
}

/**
 * A free floor tile beside `p` (eight neighbours), the nearest to `w`: where a helper stands to
 * hand a smith his materials, or to reach a station or chest someone else stands at.
 */
export function besideSpot(s: GameState, w: Worker, p: P): P | null {
  const bodies = bodyTiles(s);
  const taken = new Set(s.workers.filter((o) => o !== w).flatMap((o) => touched(o)));
  const c = { x: Math.floor(p.x + EPS), y: Math.floor(p.y + EPS) };
  let best: P | null = null;
  let bestD = Infinity;
  for (const d of DIRS) {
    const n = { x: c.x + d.x, y: c.y + d.y };
    if (!floor(n.x, n.y, bodies) || taken.has(key(n.x, n.y))) continue;
    const dist = Math.hypot(n.x - w.x, n.y - w.y);
    if (dist < bestD) {
      bestD = dist;
      best = n;
    }
  }
  return best;
}

/** Is someone other than `w` standing on (or stepping onto) the tile of `p`? */
export function tileTaken(s: GameState, w: Worker, p: P) {
  const k = key(Math.floor(p.x + EPS), Math.floor(p.y + EPS));
  return s.workers.some((o) => o !== w && touched(o).includes(k));
}
