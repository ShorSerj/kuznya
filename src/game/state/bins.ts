// A resource storage's own window: which material it holds (and changing that),
// how full it is, buying more right into it.

import { CRATE_ITEMS, ITEMS, SHOP, type ItemId } from '../data';
import { buy } from './actions';
import { binCap, count, log } from './inventory';
import { binStock, storageCap } from './layout';
import { canBuy, knownMaterial } from './rules';
import type { GameState } from './types';

/**
 * Materials that share one kind of storage: ingots lie on a pallet, logs on a rack,
 * ore, coal and tin in a crate. A storage can be switched only within its kind.
 */
export const BIN_KINDS: { kind: 'pallet' | 'rack' | 'crate'; items: ItemId[]; title: string; type: string }[] = [
  { kind: 'pallet', items: ['copper_ingot', 'bronze_ingot', 'iron_bloom', 'iron_bar'], title: 'складе слитков', type: 'Тип слитков' },
  { kind: 'rack', items: ['wood'], title: 'поленнице', type: 'Тип древесины' },
  { kind: 'crate', items: CRATE_ITEMS, title: 'ящике сырья', type: 'Тип сырья' },
];

export const binKind = (item: ItemId) => BIN_KINDS.find((k) => k.items.includes(item)) ?? BIN_KINDS[2];

const binOf = (s: GameState, uid: number) => s.stations.find((x) => x.uid === uid && x.kind === 'bin' && x.item);

/** Why this storage cannot be switched to that material, or null if it can. */
export function retypeBlocker(s: GameState, uid: number, to: ItemId): string | null {
  const st = binOf(s, uid);
  if (!st) return 'нет такого склада';
  const from = st.item!;
  if (from === to) return 'уже хранит это';
  if (!binKind(from).items.includes(to)) return 'сюда это не положить';
  if (!knownMaterial(s, to)) return `${ITEMS[to].name.toLowerCase()} пока не продают`;
  // the material it held must still fit in its other storages, so nothing is thrown away
  if (count(s, from) > storageCap(s, from) - binCap(st)) return 'сначала израсходуйте то, что лежит: остальным складам не хватит места';
  return null;
}

/** Switch a storage to another material of the same kind. */
export function retypeBin(s: GameState, uid: number, to: ItemId) {
  if (retypeBlocker(s, uid, to) !== null) return false;
  const st = binOf(s, uid)!;
  st.item = to;
  log(s, `Склад теперь для: ${ITEMS[to].name.toLowerCase()}.`);
  return true;
}

/** How many more pieces this one storage takes: its own free room, never more than the material's total room. */
export function binRoom(s: GameState, uid: number) {
  const st = binOf(s, uid);
  if (!st) return 0;
  const item = st.item!;
  return Math.max(0, Math.min(binCap(st) - binStock(s, st), storageCap(s, item) - count(s, item)));
}

/**
 * Why n pieces cannot be bought into this storage, or null if they can.
 * No debt: the smithy pays wages from the same purse, and there is no lender in the game.
 */
export function restockBlocker(s: GameState, uid: number, n: number): string | null {
  const st = binOf(s, uid);
  if (!st) return 'нет такого склада';
  const item = st.item!;
  const price = SHOP[item];
  if (price === undefined || !canBuy(s, item)) return 'торговец это пока не продаёт';
  if (binRoom(s, uid) < n) return 'не хватит места';
  if (s.coins < price * n) return 'не хватает монет';
  return null;
}

/** Buy n pieces of the storage's material from the merchant. */
export function restockBin(s: GameState, uid: number, n: number) {
  if (restockBlocker(s, uid, n) !== null) return false;
  return buy(s, binOf(s, uid)!.item!, n);
}

/** Fill a storage to the brim in one go (right click in the scene): n = the room it has, cost = shop price of that, why = what stops it. */
export function refillPlan(s: GameState, uid: number) {
  const st = binOf(s, uid);
  const n = st ? binRoom(s, uid) : 0;
  const cost = n * (st ? SHOP[st.item!] ?? 0 : 0);
  const why = !st ? null : n === 0 ? 'склад полон' : restockBlocker(s, uid, n);
  return { n, cost, why, item: st?.item as ItemId | undefined };
}

export function refillBin(s: GameState, uid: number) {
  const { n, why } = refillPlan(s, uid);
  return why === null && restockBin(s, uid, n);
}
