// Building in the mine («Мастерская» in the mine): buy a piece and set it on a free tile of the cave floor, move one,
// take one down. The ore cart, a crushing stone and a bedroll for every miner must stay.

import { REFUND } from '../data';
import { MINE_DEFS, onFloor, tilesOfItem, type MineItem, type MineKind } from '../mineMap';
import { log } from './inventory';
import { mineItems } from './mine';
import type { GameState, Rot } from './types';
import { miners } from './workers';

export function mineMustKeep(s: GameState, kind: MineKind) {
  if (kind === 'bedroll') return Math.max(1, miners(s.workers).length);
  return kind === 'cart' || kind === 'sorter' ? 1 : 0;
}

/** Why the piece cannot stand there (off the floor, or on another piece), or null. `uid`: the piece being moved. */
export function minePlaceBlocker(s: GameState, kind: MineKind, x: number, y: number, rot: Rot = 0, uid?: number): string | null {
  const mine = tilesOfItem(kind, x, y, rot);
  if (mine.some(([i, j]) => !onFloor(i, j))) return 'Здесь скала: места нет.';
  const taken = new Set(mineItems(s).filter((o) => o.uid !== uid).flatMap((o) => tilesOfItem(o.kind, o.x, o.y, o.rot).map(([i, j]) => `${i},${j}`)));
  if (mine.some(([i, j]) => taken.has(`${i},${j}`))) return 'Место занято.';
  return null;
}

export function mineBuyBlocker(s: GameState, kind: MineKind): string | null {
  const d = MINE_DEFS[kind];
  if (d.price <= 0) return 'Это не продаётся.';
  if (s.coins < d.price) return `Не хватает ${d.price - s.coins} мон.`;
  return null;
}

export function buildMine(s: GameState, kind: MineKind, x: number, y: number, rot: Rot = 0) {
  if (mineBuyBlocker(s, kind) || minePlaceBlocker(s, kind, x, y, rot)) return false;
  s.coins -= MINE_DEFS[kind].price;
  const it: MineItem = { uid: s.nextId++, kind, x, y, rot };
  mineItems(s).push(it);
  log(s, `В шахте поставлено: ${MINE_DEFS[kind].name.toLowerCase()}.`);
  return true;
}

export function moveMine(s: GameState, uid: number, x: number, y: number, rot: Rot = 0) {
  const it = mineItems(s).find((o) => o.uid === uid);
  if (!it || minePlaceBlocker(s, it.kind, x, y, rot, uid)) return false;
  Object.assign(it, { x, y, rot });
  return true;
}

export function mineRemoveBlocker(s: GameState, uid: number): string | null {
  const it = mineItems(s).find((o) => o.uid === uid);
  if (!it) return 'Такого нет.';
  if (mineItems(s).filter((o) => o.kind === it.kind).length <= mineMustKeep(s, it.kind)) return 'Без этого шахтёрам не обойтись.';
  return null;
}

export function removeMine(s: GameState, uid: number) {
  if (mineRemoveBlocker(s, uid)) return false;
  const it = mineItems(s).find((o) => o.uid === uid)!;
  s.mine.items = mineItems(s).filter((o) => o !== it);
  s.coins += Math.floor(MINE_DEFS[it.kind].price * REFUND);
  for (const w of s.workers) if (w.mn?.at === uid) w.mn.at = undefined;
  return true;
}
