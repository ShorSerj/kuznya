// Stock in the stores (inventory keys with quality) and the event log.

import { ITEMS, type ItemId, type Quality } from '../data';
import type { GameState } from './types';

export function invKey(item: ItemId, q?: Quality) {
  return ITEMS[item].hasQuality ? `${item}@${q ?? 1}` : item;
}

export function parseKey(key: string): { item: ItemId; quality?: Quality } {
  const [item, q] = key.split('@');
  return { item: item as ItemId, quality: q === undefined ? undefined : (Number(q) as Quality) };
}

export function count(s: GameState, item: ItemId) {
  return Object.entries(s.inv)
    .filter(([k]) => parseKey(k).item === item)
    .reduce((a, [, n]) => a + n, 0);
}

export function add(s: GameState, key: string, n: number) {
  s.inv[key] = (s.inv[key] ?? 0) + n;
  if (s.inv[key] <= 0) delete s.inv[key];
}

/** Remove n of an item, lowest quality first. Returns the keys taken. */
export function takeAny(s: GameState, item: ItemId, n: number) {
  const took: Record<string, number> = {};
  const keys = Object.keys(s.inv)
    .filter((k) => parseKey(k).item === item)
    .sort((a, b) => (parseKey(a).quality ?? 0) - (parseKey(b).quality ?? 0));
  for (const k of keys) {
    const t = Math.min(n, s.inv[k]);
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
