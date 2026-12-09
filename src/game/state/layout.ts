// Workshop layout: station footprints, where smiths stand, placing,
// moving and removing equipment, storage capacity.

import { BIN_CAP, GRID_H, GRID_W, ITEMS, MATERIALS, REFUND, STATION_DEFS, STORAGE_CAP, type ItemId, type StationKind } from '../data';
import { log } from './inventory';
import type { GameState, Rot, Station } from './types';

/** Width and height in tiles of a station turned this way. */
export function footprint(kind: StationKind, rot: Rot = 0) {
  const w = STATION_DEFS[kind].w;
  return rot % 2 === 0 ? { w, h: 1 } : { w: 1, h: w };
}

/** Where a worker stands to use a station: centred on its work side. */
export function standSpot(st: Station) {
  const rot = st.rot ?? 0;
  const f = footprint(st.kind, rot);
  const cx = st.x + (f.w - 1) / 2;
  const cy = st.y + (f.h - 1) / 2;
  if (rot === 0) return { x: cx, y: st.y + 1 };
  if (rot === 2) return { x: cx, y: st.y - 1 };
  if (rot === 1) return { x: st.x - 1, y: cy };
  return { x: st.x + 1, y: cy };
}

export function stationName(st: Station) {
  return st.kind === 'bin' && st.item ? `Склад: ${ITEMS[st.item].name.toLowerCase()}` : STATION_DEFS[st.kind].name;
}

/** Tiles taken by a station: its footprint and the line on its work side where smiths stand. */
export function tilesOf(kind: StationKind, x: number, y: number, rot: Rot = 0) {
  const f = footprint(kind, rot);
  const body: [number, number][] = [];
  const front: [number, number][] = [];
  for (let i = 0; i < f.w; i++) for (let j = 0; j < f.h; j++) body.push([x + i, y + j]);
  for (let i = 0; i < STATION_DEFS[kind].w; i++) {
    if (rot === 0) front.push([x + i, y + 1]);
    else if (rot === 2) front.push([x + i, y - 1]);
    else if (rot === 1) front.push([x - 1, y + i]);
    else front.push([x + 1, y + i]);
  }
  return { body, front };
}

const key = ([x, y]: [number, number]) => `${x},${y}`;
/** Row 0 is the back wall: everything must stay on the floor. */
const onFloor = ([x, y]: [number, number]) => x >= 0 && x < GRID_W && y >= 1 && y < GRID_H;

/** Can a station of this kind, turned by rot, go with its top-left tile at (x, y)? */
export function canPlace(s: GameState, kind: StationKind, x: number, y: number, ignoreUid?: number, rot: Rot = 0) {
  const mine = tilesOf(kind, x, y, rot);
  if (!mine.body.every(onFloor) || !mine.front.every(onFloor)) return false;
  const taken = new Set<string>();
  const blocked = new Set<string>();
  for (const st of s.stations) {
    if (st.uid === ignoreUid) continue;
    const t = tilesOf(st.kind, st.x, st.y, st.rot);
    t.body.forEach((p) => {
      taken.add(key(p));
      blocked.add(key(p));
    });
    t.front.forEach((p) => blocked.add(key(p)));
  }
  // own footprint may not cover anything; own work tiles may not cover equipment
  return mine.body.every((p) => !blocked.has(key(p))) && mine.front.every((p) => !taken.has(key(p)));
}

/** Station whose footprint covers this tile. */
export function stationAt(s: GameState, x: number, y: number) {
  return s.stations.find((st) => {
    const f = footprint(st.kind, st.rot);
    return x >= st.x && x < st.x + f.w && y >= st.y && y < st.y + f.h;
  });
}

/** A smith has booked this station for a job. */
export function stationBusy(s: GameState, uid: number) {
  return s.jobs.some((j) => j.workerId !== null && j.stationUid === uid);
}

export function build(s: GameState, kind: StationKind, x: number, y: number, item?: ItemId, rot: Rot = 0) {
  const def = STATION_DEFS[kind];
  if (s.coins < def.cost || !canPlace(s, kind, x, y, undefined, rot)) return false;
  if (kind === 'bin' && (!item || !MATERIALS.includes(item))) return false;
  s.coins -= def.cost;
  const st: Station = { uid: s.nextId++, kind, x, y };
  if (kind === 'bin') st.item = item;
  if (rot) st.rot = rot;
  s.stations.push(st);
  log(s, `Построено: ${stationName(st)}.`);
  return true;
}

export function moveStation(s: GameState, uid: number, x: number, y: number, rot?: Rot) {
  const st = s.stations.find((x) => x.uid === uid);
  if (!st) return false;
  const r = rot ?? st.rot ?? 0;
  if (stationBusy(s, uid) || !canPlace(s, st.kind, x, y, uid, r)) return false;
  st.x = x;
  st.y = y;
  if (r) st.rot = r;
  else delete st.rot;
  return true;
}

/** Why a station cannot be taken down, or null if it can. */
export function removeBlocker(s: GameState, uid: number): string | null {
  const st = s.stations.find((x) => x.uid === uid);
  if (!st) return 'нет такого';
  if (stationBusy(s, uid)) return 'занято кузнецом';
  // the barrel is optional: the smithy can work without one
  if (st.kind !== 'bin' && st.kind !== 'barrel' && s.stations.filter((x) => x.kind === st.kind).length === 1) return 'последний такой';
  return null;
}

/** Take equipment down; half its price comes back. */
export function removeStation(s: GameState, uid: number) {
  if (removeBlocker(s, uid) !== null) return false;
  const st = s.stations.find((x) => x.uid === uid)!;
  const back = Math.floor(STATION_DEFS[st.kind].cost * REFUND);
  s.stations = s.stations.filter((x) => x !== st);
  s.coins += back;
  log(s, `Разобрано: ${stationName(st)}, +${back} монет.`);
  return true;
}

/** How much of a material the workshop can hold; Infinity for finished goods. */
export function storageCap(s: GameState, item: ItemId) {
  if (!MATERIALS.includes(item)) return Infinity;
  return s.stations.reduce(
    (a, st) => a + (st.kind === 'storage' ? STORAGE_CAP : st.kind === 'bin' && st.item === item ? BIN_CAP : 0),
    0,
  );
}
