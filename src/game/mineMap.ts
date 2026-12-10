// The mine location: a cramped cave with an ore cart, a bedroll and a crushing stone, ringed by ore veins.
// Pure data in world units (1 = one tile), the cave floor's middle is (0, 0). The rules (state/mine.ts) walk miners
// between these spots; the scene (mine3d.ts) draws them. Realistic for the copper and bronze age: copper ore, tin, coal.

import type { Rot } from './state/types';
import type { Spot } from './forestMap';

export type MineOre = 'copper_ore' | 'iron_ore' | 'tin' | 'coal';
export const MINE_ORES: MineOre[] = ['copper_ore', 'tin', 'coal', 'iron_ore'];

/** What can stand on the cave floor. The cart, bedroll and crushing stone do the work; the lantern and the prop only light and shore it up. */
export type MineKind = 'cart' | 'bedroll' | 'sorter' | 'lantern' | 'prop';

export interface MineItem {
  uid: number;
  kind: MineKind;
  /** Top-left tile of the footprint as turned. */
  x: number;
  y: number;
  rot: Rot;
}

export interface MineDef {
  name: string;
  desc: string;
  /** 0: not sold (the ore cart comes with the mine). */
  price: number;
  w: number;
  d: number;
  /** Where a miner stands to use it, from the centre, at rot 0; the front is +z. */
  stand?: Spot;
}

export const MINE_DEFS: Record<MineKind, MineDef> = {
  cart: { name: 'Рудная вагонетка', desc: 'Сюда шахтёр грузит руду; на рассвете её увозят в кузню.', price: 0, w: 2, d: 2, stand: { x: 0, y: 1.5 } },
  bedroll: { name: 'Лежанка', desc: 'Здесь шахтёр спит, когда устал и после смены. Нужна одна на шахтёра.', price: 500, w: 1, d: 2, stand: { x: 0, y: 1.3 } },
  sorter: { name: 'Дробильный камень', desc: 'Плита с молотом: здесь куски породы дробят и отбирают руду.', price: 350, w: 2, d: 1, stand: { x: 0, y: 0.9 } },
  lantern: { name: 'Шахтёрская лампа', desc: 'Масляная лампа: в забое без света не видно жилы.', price: 120, w: 1, d: 1 },
  prop: { name: 'Крепь', desc: 'Стойки с перекладиной держат свод над головами.', price: 80, w: 1, d: 1 },
};
export const MINE_KINDS = Object.keys(MINE_DEFS) as MineKind[];

/** The cave floor: a small ellipse round (0, 0), in tiles (Ser: little room down there). */
export const CAVE = { rx: 4.8, ry: 3.6 };

/** The pieces a new game starts with (negative uids). A lantern comes with it: the dark is no place to start. */
export function defaultMineItems(): MineItem[] {
  return [
    { uid: -11, kind: 'cart', x: -1, y: -2, rot: 0 },
    { uid: -12, kind: 'bedroll', x: -3, y: 0, rot: 0 },
    { uid: -13, kind: 'sorter', x: 0, y: 1, rot: 0 },
    { uid: -14, kind: 'lantern', x: 2, y: -1, rot: 0 },
  ];
}

export function sizeOf(kind: MineKind, rot: Rot = 0) {
  const d = MINE_DEFS[kind];
  return rot % 2 ? { w: d.d, h: d.w } : { w: d.w, h: d.d };
}

export function centreOf(it: MineItem): Spot {
  const s = sizeOf(it.kind, it.rot);
  return { x: it.x + s.w / 2, y: it.y + s.h / 2 };
}

/** Where a miner stands to use a piece; `slot` 1 stands a little to the side so two do not stack. */
export function standOf(it: MineItem, slot = 0): Spot {
  const st = MINE_DEFS[it.kind].stand ?? { x: 0, y: 1 };
  const c = centreOf(it);
  const yaw = (it.rot * Math.PI) / 2;
  const off = { x: st.x + slot * 0.6, y: st.y };
  return { x: c.x + off.x * Math.cos(yaw) + off.y * Math.sin(yaw), y: c.y - off.x * Math.sin(yaw) + off.y * Math.cos(yaw) };
}

export function tilesOfItem(kind: MineKind, x: number, y: number, rot: Rot = 0) {
  const s = sizeOf(kind, rot);
  const out: [number, number][] = [];
  for (let i = 0; i < s.w; i++) for (let j = 0; j < s.h; j++) out.push([x + i, y + j]);
  return out;
}

/** Is the tile (by its top-left corner) on the cave floor? */
export const onFloor = (i: number, j: number) => ((i + 0.5) / CAVE.rx) ** 2 + ((j + 0.5) / CAVE.ry) ** 2 <= 1;

export interface Vein {
  id: number;
  x: number;
  y: number;
  ore: MineOre;
  size: number;
}

/** Ore faces round the cave wall, in a fixed order so every load looks the same: mostly copper, some tin, a little coal. */
const ORDER: MineOre[] = ['copper_ore', 'tin', 'copper_ore', 'coal', 'iron_ore', 'tin', 'copper_ore', 'coal', 'copper_ore', 'tin', 'iron_ore', 'coal'];
export const VEINS: Vein[] = ORDER.map((ore, id) => {
  const a = (id / ORDER.length) * Math.PI * 2 + 0.2;
  return { id, x: Math.cos(a) * (CAVE.rx + 0.7), y: Math.sin(a) * (CAVE.ry + 0.7), ore, size: 0.9 + ((id * 37) % 5) / 10 };
});
export const VEIN_BY_ID: Record<number, Vein> = Object.fromEntries(VEINS.map((v) => [v.id, v]));

/** Where a miner stands to break a vein: on the floor side of the face. */
export function standByVein(v: Vein): Spot {
  const d = Math.hypot(v.x, v.y) || 1;
  return { x: v.x - (v.x / d) * 1.4, y: v.y - (v.y / d) * 1.4 };
}
