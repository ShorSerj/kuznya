// «Пол»: floor coverings, laid on a whole block («огромная клетка») at a time. Only the look: the rules never read them.

import { FLOOR_DEFS, PLOT_H, PLOT_W, REFUND, type FloorKind } from '../data';
import { log } from './inventory';
import type { GameState } from './types';
import { blockKey } from './walls';

/** Why this covering cannot go on block (i, j), or null if it can. */
export function floorBlocker(s: GameState, i: number, j: number, kind: FloorKind): string | null {
  if (i < 0 || j < 0 || i >= PLOT_W || j >= PLOT_H) return 'за пределами участка';
  if (s.floors[blockKey(i, j)] === kind) return 'здесь уже такой пол';
  if (s.coins < FLOOR_DEFS[kind].cost) return `не хватает ${FLOOR_DEFS[kind].cost - s.coins} мон.`;
  return null;
}

/** Lay a covering on a block, in place of the one there. */
export function layFloor(s: GameState, i: number, j: number, kind: FloorKind) {
  if (floorBlocker(s, i, j, kind) !== null) return false;
  s.coins -= FLOOR_DEFS[kind].cost;
  s.floors = { ...s.floors, [blockKey(i, j)]: kind };
  log(s, `Уложено: ${FLOOR_DEFS[kind].name.toLowerCase()}.`);
  return true;
}

/** Take a covering up; REFUND of its price comes back. */
export function removeFloor(s: GameState, i: number, j: number) {
  const k = blockKey(i, j);
  const kind = s.floors[k];
  if (!kind) return false;
  const back = Math.floor(FLOOR_DEFS[kind].cost * REFUND);
  const rest = { ...s.floors };
  delete rest[k];
  s.floors = rest;
  s.coins += back;
  log(s, `Пол снят, +${back} монет.`);
  return true;
}
