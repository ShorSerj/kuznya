// Stock: materials in the storages (s.inv), finished goods in the chests
// (Station.goods); inventory keys carry quality. Plus the event log.

import { BIN_CAP, BIN_CAP_2, CHEST_CAP, CHEST_CAP_2, ITEMS, MATERIALS, type ItemId, type Quality } from '../data';
import type { GameState, Station } from './types';

export function invKey(item: ItemId, q?: Quality) {
  return ITEMS[item].hasQuality ? `${item}@${q ?? 1}` : item;
}

export function parseKey(key: string): { item: ItemId; quality?: Quality } {
  const [item, q] = key.split('@');
  return { item: item as ItemId, quality: q === undefined ? undefined : (Number(q) as Quality) };
}

/** Finished goods (anything that is not a material) are kept in chests. */
export const isGood = (item: ItemId) => !MATERIALS.includes(item);

/** What one resource storage / one chest holds: doubled by the upgrade «Хранилища II». */
export const binCap = (s: GameState) => (s.upgrades.includes('storage2') ? BIN_CAP_2 : BIN_CAP);
export const chestCap = (s: GameState) => (s.upgrades.includes('storage2') ? CHEST_CAP_2 : CHEST_CAP);

export const chests = (s: GameState) => s.stations.filter((st) => st.kind === 'chest');

/** Stations (not chests) where a smith left finished pieces for a helper to carry off (helpers.ts). */
export const trays = (s: GameState) => s.stations.filter((st) => st.kind !== 'chest' && chestCount(st) > 0);

/** Pieces lying in one chest. */
export function chestCount(st: Station) {
  return Object.values(st.goods ?? {}).reduce((a, n) => a + n, 0);
}

/** Everything the smithy holds: storages and chests together, by inventory key. */
export function stock(s: GameState): Record<string, number> {
  const all = { ...s.inv };
  // pieces left at a station for a helper count as well: they can be sold or handed over right there
  for (const st of s.stations) for (const [k, n] of Object.entries(st.goods ?? {})) all[k] = (all[k] ?? 0) + n;
  return all;
}

export function count(s: GameState, item: ItemId) {
  return Object.entries(stock(s))
    .filter(([k]) => parseKey(k).item === item)
    .reduce((a, [, n]) => a + n, 0);
}

function bump(rec: Record<string, number>, key: string, n: number) {
  rec[key] = (rec[key] ?? 0) + n;
  if (rec[key] <= 0) delete rec[key];
}

/** Put goods into one chest (it may go over its size: nothing is ever lost). */
export function putInChest(st: Station, key: string, n: number) {
  st.goods ??= {};
  bump(st.goods, key, n);
}

/**
 * Add (n > 0) or remove (n < 0) stock. Goods go into the first chest with room and are
 * taken from the last chests first, so the first ones stay full; materials go to the storages.
 */
export function add(s: GameState, key: string, n: number) {
  const box = chests(s);
  if (!isGood(parseKey(key).item) || box.length === 0) return bump(s.inv, key, n);
  if (n > 0) {
    const st = box.find((c) => chestCount(c) + n <= chestCap(s)) ?? box[box.length - 1];
    return putInChest(st, key, n);
  }
  let left = -n;
  // goods from an old save that are not in a chest yet go first
  const loose = Math.min(left, s.inv[key] ?? 0);
  if (loose > 0) {
    bump(s.inv, key, -loose);
    left -= loose;
  }
  // pieces waiting at the stations go before those in the chests
  for (const st of [...trays(s), ...[...box].reverse()]) {
    if (left === 0) break;
    const t = Math.min(left, st.goods?.[key] ?? 0);
    if (t > 0) putInChest(st, key, -t);
    left -= t;
  }
}

/** Remove n of an item, lowest quality first. Returns the keys taken. */
export function takeAny(s: GameState, item: ItemId, n: number) {
  const took: Record<string, number> = {};
  const all = stock(s);
  const keys = Object.keys(all)
    .filter((k) => parseKey(k).item === item)
    .sort((a, b) => (parseKey(a).quality ?? 0) - (parseKey(b).quality ?? 0));
  for (const k of keys) {
    const t = Math.min(n, all[k]);
    add(s, k, -t);
    took[k] = (took[k] ?? 0) + t;
    n -= t;
    if (n === 0) break;
  }
  return took;
}

export function log(s: GameState, msg: string) {
  s.log.unshift(msg);
  if (s.log.length > 30) s.log.length = 30;
}
