// Workshop layout: station footprints, where smiths stand, placing,
// moving and removing equipment, storage capacity.

import { CRATE_ITEMS, CRATE_SIZE, DEFAULT_LAYOUT, GRID_H, GRID_W, ITEMS, MATERIALS, REFUND, SHOWCASE_SPOT, STARTING_BINS, STATION_AFTER, STATION_DEFS, STATION_UPGRADE, STORAGE_CAP, storeCost, isFurnishing, isRestKind, isSeat, type ItemId, type StationKind } from '../data';
import { add, binCap, chestCap, chestCount, chests, count, isGood, log, parseKey, putInChest } from './inventory';
import type { GameState, Rot, Station } from './types';
import { seatCount } from './workday';
import { reachable, showcaseFits, wallBetween } from './walls';

/** Width and depth in tiles of an unturned station; a storage's size depends on what it holds. */
export function stationSize(kind: StationKind, item?: ItemId) {
  if (kind === 'bin' && item && CRATE_ITEMS.includes(item)) return { w: CRATE_SIZE, d: CRATE_SIZE };
  const { w, d = 1 } = STATION_DEFS[kind];
  return { w, d };
}

/** Width and height in tiles of a station turned this way. */
export function footprint(kind: StationKind, rot: Rot = 0, item?: ItemId) {
  const { w, d } = stationSize(kind, item);
  return rot % 2 === 0 ? { w, h: d } : { w: d, h: w };
}

/** Where a worker stands to use a station: centred on its work side. */
export function standSpot(st: Station) {
  const rot = st.rot ?? 0;
  const f = footprint(st.kind, rot, st.item);
  const cx = st.x + (f.w - 1) / 2;
  const cy = st.y + (f.h - 1) / 2;
  if (rot === 0) return { x: cx, y: st.y + f.h };
  if (rot === 2) return { x: cx, y: st.y - 1 };
  if (rot === 1) return { x: st.x - 1, y: cy };
  return { x: st.x + f.w, y: cy };
}

export function stationName(st: Station) {
  const name = st.kind === 'bin' && st.item ? `Склад: ${ITEMS[st.item].name.toLowerCase()}` : STATION_DEFS[st.kind].name;
  return st.lvl === 2 ? `${name}, 2 ур.` : name;
}

/** Tiles taken by a station: its footprint and the line on its work side where smiths stand. */
export function tilesOf(kind: StationKind, x: number, y: number, rot: Rot = 0, item?: ItemId) {
  const f = footprint(kind, rot, item);
  const body: [number, number][] = [];
  const front: [number, number][] = [];
  for (let i = 0; i < f.w; i++) for (let j = 0; j < f.h; j++) body.push([x + i, y + j]);
  // rest furniture and lights have no work line: a bench fills the back half of its tiles, the front half is
  // the gap a worker steps into to sit (seatSpot), so it stands one tile deep in all (Ser's sample)
  for (let i = 0; i < (isFurnishing(kind) ? 0 : stationSize(kind, item).w); i++) {
    if (rot === 0) front.push([x + i, y + f.h]);
    else if (rot === 2) front.push([x + i, y - 1]);
    else if (rot === 1) front.push([x - 1, y + i]);
    else front.push([x + f.w, y + i]);
  }
  return { body, front };
}

const key = ([x, y]: [number, number]) => `${x},${y}`;
/**
 * Can a station of this kind, turned by rot, go with its top-left tile at (x, y)? Everything inside the hall
 * where the workers can walk, no wall through it; the pickup window only against a plain outer wall (it is built into it).
 */
export function canPlace(s: GameState, kind: StationKind, x: number, y: number, ignoreUid?: number, rot: Rot = 0, item?: ItemId) {
  const mine = tilesOf(kind, x, y, rot, item);
  const all = [...mine.body, ...mine.front];
  if (!all.every(([tx, ty]) => reachable(s, tx, ty))) return false;
  const here = new Set(all.map(key));
  const cut = ([tx, ty]: [number, number]) =>
    (here.has(key([tx + 1, ty])) && wallBetween(s, tx, ty, tx + 1, ty)) || (here.has(key([tx, ty + 1])) && wallBetween(s, tx, ty, tx, ty + 1));
  if (all.some(cut)) return false;
  if (kind === 'showcase' && !showcaseFits(s, x, y, rot)) return false;
  const taken = new Set<string>();
  const blocked = new Set<string>();
  for (const st of s.stations) {
    if (st.uid === ignoreUid) continue;
    const t = tilesOf(st.kind, st.x, st.y, st.rot, st.item);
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
    const f = footprint(st.kind, st.rot, st.item);
    return x >= st.x && x < st.x + f.w && y >= st.y && y < st.y + f.h;
  });
}

/** A smith has booked this station for a job. */
export function stationBusy(s: GameState, uid: number) {
  return s.jobs.some((j) => j.workerId !== null && j.stationUid === uid);
}

/** Is this equipment open to the smithy yet? The smelter comes with «Плавка меди». */
export function canBuild(s: GameState, kind: StationKind) {
  const after = STATION_AFTER[kind];
  const up = STATION_UPGRADE[kind];
  return (!after || s.unlocked.includes(after)) && (!up || s.upgrades.includes(up));
}

export function build(s: GameState, kind: StationKind, x: number, y: number, item?: ItemId, rot: Rot = 0, lvl?: 2) {
  const cost = storeCost(kind, lvl);
  if (lvl === 2 && (!s.upgrades.includes('storage2') || (kind !== 'bin' && kind !== 'chest'))) return false;
  if (!canBuild(s, kind) || s.coins < cost || !canPlace(s, kind, x, y, undefined, rot, item)) return false;
  if (kind === 'bin' && (!item || !MATERIALS.includes(item))) return false;
  s.coins -= cost;
  const st: Station = { uid: s.nextId++, kind, x, y };
  if (lvl === 2) st.lvl = 2;
  if (kind === 'bin') st.item = item;
  if (kind === 'chest') st.goods = {};
  if (rot) st.rot = rot;
  s.stations.push(st);
  log(s, `Построено: ${stationName(st)}.`);
  return true;
}

export function moveStation(s: GameState, uid: number, x: number, y: number, rot?: Rot) {
  const st = s.stations.find((x) => x.uid === uid);
  if (!st) return false;
  const r = rot ?? st.rot ?? 0;
  // built into the wall: only the pickup window moves, along the outer walls (canPlace)
  if (STATION_DEFS[st.kind].fixed && st.kind !== 'showcase') return false;
  if (stationBusy(s, uid) || !canPlace(s, st.kind, x, y, uid, r, st.item)) return false;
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
  if (STATION_DEFS[st.kind].fixed) return 'встроено в стену';
  if (stationBusy(s, uid)) return 'занято кузнецом';
  if (st.kind === 'chest' && chestCount(st) > 0) return 'в сундуке есть изделия: сначала продайте или отдайте их';
  // the barrel, the rest corner and the lights are optional: the smithy can work without them
  if (isRestKind(st.kind) && isSeat(st.kind) && seatCount(s) - (STATION_DEFS[st.kind].seats ?? 0) < s.workers.length) return 'работникам не хватит мест на скамьях';
  if (st.kind !== 'bin' && st.kind !== 'barrel' && st.kind !== 'grindstone' && !isFurnishing(st.kind) && s.stations.filter((x) => x.kind === st.kind).length === 1) return 'последний такой';
  return null;
}

/** Why a storage, chest or smelter cannot be upgraded to level 2 (a smelter: lined), or null if it can. */
export function upgradeBlocker(s: GameState, uid: number): string | null {
  const st = s.stations.find((x) => x.uid === uid);
  if (!st || (st.kind !== 'bin' && st.kind !== 'chest' && st.kind !== 'smelter' && st.kind !== 'forge')) return 'нечего улучшать';
  if (st.lvl === 2) return 'уже 2 ур.';
  if (st.kind === 'smelter' && !s.upgrades.includes('lining')) return 'сначала изучите «Огнеупорную обмазку» в «Дереве мастерства»';
  if (st.kind === 'forge' && !s.upgrades.includes('bellows')) return 'сначала изучите «Меха для горна» в «Дереве мастерства»';
  if (st.kind !== 'smelter' && st.kind !== 'forge' && !s.upgrades.includes('storage2')) return 'сначала изучите «Хранилища II» в «Дереве мастерства»';
  const price = storeCost(st.kind, 2) - storeCost(st.kind);
  if (s.coins < price) return `не хватает ${price - s.coins} мон.`;
  return null;
}

/** Upgrade a placed storage, chest or smelter to level 2 for the difference in price; it stays where it is. */
export function upgradeStation(s: GameState, uid: number) {
  if (upgradeBlocker(s, uid) !== null) return false;
  const st = s.stations.find((x) => x.uid === uid)!;
  s.coins -= storeCost(st.kind, 2) - storeCost(st.kind);
  st.lvl = 2;
  log(s, `Улучшено: ${stationName(st)}.`);
  return true;
}

/** Take equipment down; half its price comes back. */
export function removeStation(s: GameState, uid: number) {
  if (removeBlocker(s, uid) !== null) return false;
  const st = s.stations.find((x) => x.uid === uid)!;
  const back = Math.floor(storeCost(st.kind, st.lvl) * REFUND);
  s.stations = s.stations.filter((x) => x !== st);
  // pieces a smith left on it for a helper go to the chests
  if (st.kind !== 'chest') for (const [k, n] of Object.entries(st.goods ?? {})) add(s, k, n);
  s.coins += back;
  log(s, `Разобрано: ${stationName(st)}, +${back} монет.`);
  return true;
}

/** How much of a material the workshop can hold; for finished goods, how many pieces of all kinds the chests hold. */
export function storageCap(s: GameState, item: ItemId) {
  if (isGood(item)) return chests(s).reduce((a, c) => a + chestCap(c), 0);
  return s.stations.reduce(
    (a, st) => a + (st.kind === 'storage' ? STORAGE_CAP : st.kind === 'bin' && st.item === item ? binCap(st) : 0),
    0,
  );
}

/** A place materials are kept: the general storage or a storage for one material. */
export const isStore = (st: Station) => st.kind === 'storage' || st.kind === 'bin';

/**
 * How much of its material one resource storage holds, for its picture and count tag:
 * storages of the same material fill one after another, the last one takes any overflow.
 */
export function binStock(s: GameState, st: Station) {
  if (st.kind !== 'bin' || !st.item) return 0;
  const bins = s.stations.filter((x) => x.kind === 'bin' && x.item === st.item);
  let left = count(s, st.item);
  for (const b of bins) {
    const here = b === bins[bins.length - 1] ? left : Math.min(binCap(b), left);
    if (b === st) return here;
    left -= here;
  }
  return 0;
}

/**
 * Old saves with the general storage, now that it is switched off: it becomes storages for
 * single materials on the same tiles, first for what is in stock, then for the usual starting
 * ones. Materials in stock that do not fit there get a storage on the nearest free tile,
 * so nothing is lost.
 */
export function replaceGeneralStorage(s: GameState) {
  for (const old of s.stations.filter((st) => st.kind === 'storage')) {
    s.stations = s.stations.filter((st) => st !== old);
    const has = (item: ItemId) => s.stations.some((st) => st.kind === 'bin' && st.item === item);
    const held = MATERIALS.filter((m) => count(s, m) > 0 && !has(m)).sort((a, b) => count(s, b) - count(s, a));
    const wanted = [...held, ...STARTING_BINS.filter((m) => !has(m) && !held.includes(m))];
    const rot = old.rot ?? 0;
    const tiles = tilesOf('storage', old.x, old.y, rot).body.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const add = (item: ItemId, x: number, y: number, r: Rot) => {
      const st: Station = { uid: s.nextId++, kind: 'bin', x, y, item };
      if (r) st.rot = r;
      s.stations.push(st);
    };
    // ingots and wood on the storage's own tiles; a big crate goes wherever it fits
    const crates = wanted.filter((m) => CRATE_ITEMS.includes(m));
    const small = wanted.filter((m) => !CRATE_ITEMS.includes(m));
    for (const [x, y] of tiles) {
      const item = small.shift();
      if (item) add(item, x, y, rot);
    }
    for (const item of [...small, ...crates].filter((m) => held.includes(m))) {
      const spot = nearestFree(s, old.x, old.y, 'bin', item);
      if (spot) add(item, spot.x, spot.y, 0);
    }
  }
}

/**
 * Old saves from before chests: they get one next to the storages, and the finished goods
 * that lay in the store go into the chests. Does nothing for a save that has them already.
 */
export function giveChest(s: GameState) {
  if (chests(s).length === 0) {
    // where a new game keeps it, if that is free; else as close to the storages as fits
    const home = DEFAULT_LAYOUT.find((p) => p.kind === 'chest')!;
    const store = s.stations.filter(isStore).at(-1);
    const spot = canPlace(s, 'chest', home.x, home.y)
      ? home
      : nearestFree(s, store ? store.x + 1 : home.x, store?.y ?? home.y, 'chest');
    if (spot) s.stations.push({ uid: s.nextId++, kind: 'chest', x: spot.x, y: spot.y, goods: {} });
  }
  const first = chests(s)[0];
  if (!first) return;
  for (const [k, n] of Object.entries(s.inv)) {
    if (!isGood(parseKey(k).item)) continue;
    delete s.inv[k];
    putInChest(first, k, n);
  }
}

/**
 * Old saves: the pickup window in the right wall, as in a new game (first free place along that wall).
 * A counter built in PR #64 («Витрина» bought for coins) gives way to it: its goods go to the chests, its price back.
 */
export function giveShowcase(s: GameState) {
  const spot = SHOWCASE_SPOT;
  const ok = (st: Station) => st.kind === 'showcase' && st.x === spot.x && (st.rot ?? 0) === spot.rot;
  if (s.stations.some(ok)) return;
  for (const st of s.stations.filter((x) => x.kind === 'showcase')) {
    s.stations = s.stations.filter((x) => x !== st);
    for (const [k, n] of Object.entries(st.goods ?? {})) add(s, k, n);
    s.coins += 100;
  }
  const ys = Array.from({ length: GRID_H }, (_, i) => i).sort((a, b) => Math.abs(a - spot.y) - Math.abs(b - spot.y));
  const y = ys.find((yy) => canPlace(s, 'showcase', spot.x, yy, undefined, spot.rot));
  if (y !== undefined) s.stations.push({ uid: s.nextId++, kind: 'showcase', x: spot.x, y, rot: spot.rot });
}

/** Old saves from before rest: benches where a new game has one (or as near as fits), a seat for every worker. */
export function giveBench(s: GameState) {
  if (s.stations.some((st) => isSeat(st.kind))) return;
  const home = DEFAULT_LAYOUT.find((p) => p.kind === 'bench')!;
  do {
    const rot = home.rot ?? 0;
    const spot = canPlace(s, 'bench', home.x, home.y, undefined, rot) ? { ...home, rot } : nearestFree(s, home.x, home.y, 'bench');
    if (!spot) return;
    const st: Station = { uid: s.nextId++, kind: 'bench', x: spot.x, y: spot.y };
    if ('rot' in spot && spot.rot) st.rot = spot.rot as Rot;
    s.stations.push(st);
  } while (seatCount(s) < s.workers.length);
}

/**
 * Crates from when they took one tile, now 3x3: one that no longer fits moves to the nearest
 * place that does; with no room anywhere it is taken down for its full price (stock is pooled, nothing is lost).
 */
export function fitCrates(s: GameState) {
  const moved: Station[] = [];
  for (const st of s.stations.filter((x) => x.kind === 'bin' && x.item && CRATE_ITEMS.includes(x.item))) {
    if (canPlace(s, 'bin', st.x, st.y, st.uid, st.rot, st.item)) continue;
    s.stations = s.stations.filter((x) => x !== st);
    moved.push(st);
  }
  for (const st of moved) {
    const spot = nearestFree(s, st.x, st.y, 'bin', st.item);
    if (spot) s.stations.push({ ...st, x: spot.x, y: spot.y, rot: undefined });
    else s.coins += STATION_DEFS.bin.cost;
  }
}

/** Old saves that smelted in the forge: a smelter beside the first forge (or as near as fits), free. */
export function giveSmelter(s: GameState) {
  // a smelter from when it took one tile, now 2x2: where it no longer fits, it moves to the nearest place that does
  for (const st of s.stations.filter((x) => x.kind === 'smelter')) {
    if (canPlace(s, 'smelter', st.x, st.y, st.uid, st.rot)) continue;
    s.stations = s.stations.filter((x) => x !== st);
    const spot = nearestFree(s, st.x, st.y, 'smelter');
    if (spot) s.stations.push({ ...st, x: spot.x, y: spot.y, rot: undefined });
    else s.coins += STATION_DEFS.smelter.cost;
  }
  if (!s.unlocked.includes('copper_ingot') || s.stations.some((st) => st.kind === 'smelter')) return;
  const forge = s.stations.find((st) => st.kind === 'forge');
  const spot = nearestFree(s, forge ? forge.x + 2 : 0, forge?.y ?? 2, 'smelter');
  if (spot) s.stations.push({ uid: s.nextId++, kind: 'smelter', x: spot.x, y: spot.y });
}

/** Nearest top-left tile where an unturned station fits. */
function nearestFree(s: GameState, x0: number, y0: number, kind: StationKind = 'bin', item?: ItemId) {
  let best: { x: number; y: number } | null = null;
  let bestD = Infinity;
  for (let y = 1; y < GRID_H; y++)
    for (let x = 0; x < GRID_W; x++) {
      const d = Math.hypot(x - x0, y - y0);
      if (d < bestD && canPlace(s, kind, x, y, undefined, 0, item)) {
        best = { x, y };
        bestD = d;
      }
    }
  return best;
}
