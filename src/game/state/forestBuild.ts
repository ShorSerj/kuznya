// Building on the forest clearing («Мастерская» in the forest): buy a piece and set it on a free tile of the
// clearing, move one, take one down. The cart, a bedroll for every woodcutter, a block and a sawhorse must stay.

import { REFUND } from '../data';
import { FOREST_DEFS, onClearing, tilesOfItem, type ForestItem, type ForestKind } from '../forestMap';
import { log } from './inventory';
import { itemsOf } from './forest';
import type { GameState, Rot } from './types';
import { lumberjacks } from './workers';

/** Pieces the work needs: at least this many of each stay standing. */
export function mustKeep(s: GameState, kind: ForestKind) {
  if (kind === 'bedroll') return Math.max(1, lumberjacks(s.workers).length);
  return kind === 'cart' || kind === 'block' || kind === 'sawhorse' ? 1 : 0;
}

/** Why the piece cannot stand there (off the clearing, or on another piece), or null. `uid`: the piece being moved. */
export function forestPlaceBlocker(s: GameState, kind: ForestKind, x: number, y: number, rot: Rot = 0, uid?: number): string | null {
  const mine = tilesOfItem(kind, x, y, rot);
  if (mine.some(([i, j]) => !onClearing(i, j))) return 'Здесь не поляна: деревья мешают.';
  const taken = new Set(itemsOf(s).filter((o) => o.uid !== uid).flatMap((o) => tilesOfItem(o.kind, o.x, o.y, o.rot).map(([i, j]) => `${i},${j}`)));
  if (mine.some(([i, j]) => taken.has(`${i},${j}`))) return 'Место занято.';
  return null;
}

/** Why the kind cannot be bought now, or null. */
export function forestBuyBlocker(s: GameState, kind: ForestKind): string | null {
  const d = FOREST_DEFS[kind];
  if (d.price <= 0) return 'Это не продаётся.';
  if (s.coins < d.price) return `Не хватает ${d.price - s.coins} мон.`;
  return null;
}

export function buildForest(s: GameState, kind: ForestKind, x: number, y: number, rot: Rot = 0) {
  if (forestBuyBlocker(s, kind) || forestPlaceBlocker(s, kind, x, y, rot)) return false;
  s.coins -= FOREST_DEFS[kind].price;
  const it: ForestItem = { uid: s.nextId++, kind, x, y, rot };
  itemsOf(s).push(it);
  log(s, `В лесу поставлено: ${FOREST_DEFS[kind].name.toLowerCase()}.`);
  return true;
}

export function moveForest(s: GameState, uid: number, x: number, y: number, rot: Rot = 0) {
  const it = itemsOf(s).find((o) => o.uid === uid);
  if (!it || forestPlaceBlocker(s, it.kind, x, y, rot, uid)) return false;
  Object.assign(it, { x, y, rot });
  return true;
}

/** Why the piece cannot be taken down, or null. */
export function forestRemoveBlocker(s: GameState, uid: number): string | null {
  const it = itemsOf(s).find((o) => o.uid === uid);
  if (!it) return 'Такого нет.';
  if (itemsOf(s).filter((o) => o.kind === it.kind).length <= mustKeep(s, it.kind)) return 'Без этого лесорубам не обойтись.';
  return null;
}

export function removeForest(s: GameState, uid: number) {
  if (forestRemoveBlocker(s, uid)) return false;
  const it = itemsOf(s).find((o) => o.uid === uid)!;
  s.forest.items = itemsOf(s).filter((o) => o !== it);
  s.coins += Math.floor(FOREST_DEFS[it.kind].price * REFUND);
  // whoever was walking to it picks another
  for (const w of s.workers) if (w.lj?.at === uid) w.lj.at = undefined;
  return true;
}
