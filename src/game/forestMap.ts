// The forest location: a clearing with a cart, a bedroll, a chopping block and a sawhorse,
// ringed by trees. Pure data in world units (1 = one tile), the clearing's middle is (0, 0).
// The rules (state/forest.ts) walk woodcutters between these spots; the scene (forest3d.ts) draws them.

import type { Rot } from './state/types';

export interface Spot {
  x: number;
  y: number;
}

/** What can stand on the clearing. The cart, bedroll, block and sawhorse do the work; the torch and the campfire only light it. */
export type ForestKind = 'cart' | 'bedroll' | 'block' | 'sawhorse' | 'torch' | 'campfire';

export interface ForestItem {
  uid: number;
  kind: ForestKind;
  /** Top-left tile of the footprint as turned (the clearing's middle is the corner of four tiles). */
  x: number;
  y: number;
  rot: Rot;
}

export interface ForestDef {
  name: string;
  desc: string;
  /** 0: not sold (the cart comes with the clearing). */
  price: number;
  /** Footprint in tiles at rot 0 (width along x, depth along z). */
  w: number;
  d: number;
  /** Where a woodcutter stands to use it, from the centre, at rot 0; the front is +z. */
  stand?: Spot;
}

export const FOREST_DEFS: Record<ForestKind, ForestDef> = {
  cart: { name: 'Телега', desc: 'Сюда лесоруб грузит дрова; на рассвете их привозят в кузню.', price: 0, w: 2, d: 2, stand: { x: 0, y: 1.5 } },
  bedroll: { name: 'Лежанка', desc: 'Здесь лесоруб спит, когда устал и после смены. Нужна одна на лесоруба.', price: 500, w: 1, d: 2, stand: { x: 0, y: 1.3 } },
  sawhorse: { name: 'Козлы', desc: 'Здесь пилят брёвна на чурки.', price: 300, w: 2, d: 1, stand: { x: 0, y: 0.9 } },
  block: { name: 'Колода', desc: 'Колода с топором: здесь колют чурки на дрова.', price: 150, w: 1, d: 1, stand: { x: 0, y: 0.9 } },
  torch: { name: 'Факел', desc: 'Светит на поляне по вечерам.', price: 150, w: 1, d: 1 },
  campfire: { name: 'Костёр', desc: 'Тепло и свет на поляне.', price: 100, w: 1, d: 1 },
};
export const FOREST_KINDS = Object.keys(FOREST_DEFS) as ForestKind[];

/** The buildable clearing: an ellipse round (0, 0), in tiles. */
export const CLEARING = { rx: 7.4, ry: 5.8 };

/** The pieces a new game starts with (negative uids, like the forge's). */
export function defaultForestItems(): ForestItem[] {
  return [
    { uid: -1, kind: 'cart', x: -1, y: -4, rot: 0 },
    { uid: -2, kind: 'bedroll', x: -5, y: 0, rot: 0 },
    { uid: -3, kind: 'block', x: 3, y: 1, rot: 0 },
    { uid: -4, kind: 'sawhorse', x: -2, y: 3, rot: 0 },
  ];
}

/** Footprint in tiles once turned (a quarter turn swaps width and depth). */
export function sizeOf(kind: ForestKind, rot: Rot = 0) {
  const d = FOREST_DEFS[kind];
  return rot % 2 ? { w: d.d, h: d.w } : { w: d.w, h: d.d };
}

export function centreOf(it: ForestItem): Spot {
  const s = sizeOf(it.kind, it.rot);
  return { x: it.x + s.w / 2, y: it.y + s.h / 2 };
}

/** A point given from the item's centre in its own frame (front +z), turned into the forest's. */
function turned(it: ForestItem, off: Spot): Spot {
  const c = centreOf(it);
  const yaw = (it.rot * Math.PI) / 2;
  return { x: c.x + off.x * Math.cos(yaw) + off.y * Math.sin(yaw), y: c.y - off.x * Math.sin(yaw) + off.y * Math.cos(yaw) };
}

/** Where a woodcutter stands to use it; `slot` 1 stands a little to the side so two do not stack. */
export function standOf(it: ForestItem, slot = 0): Spot {
  const st = FOREST_DEFS[it.kind].stand ?? { x: 0, y: 1 };
  return turned(it, { x: st.x + slot * 0.6, y: st.y });
}

/** Tiles (top-left corners) a piece covers. */
export function tilesOfItem(kind: ForestKind, x: number, y: number, rot: Rot = 0) {
  const s = sizeOf(kind, rot);
  const out: [number, number][] = [];
  for (let i = 0; i < s.w; i++) for (let j = 0; j < s.h; j++) out.push([x + i, y + j]);
  return out;
}

/** Is the tile (by its top-left corner) on the clearing? */
export const onClearing = (i: number, j: number) => ((i + 0.5) / CLEARING.rx) ** 2 + ((j + 0.5) / CLEARING.ry) ** 2 <= 1;

export interface ForestTree {
  id: number;
  x: number;
  y: number;
  /** Trunk size scale. */
  size: number;
}

/** A tiny seeded PRNG so the forest looks the same on every load (the scene has its own copy in palette.ts). */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Trees the woodcutters fell: a ring round the clearing, then a denser backdrop that nobody cuts. */
function makeTrees(): { cut: ForestTree[]; wild: ForestTree[] } {
  const rnd = seeded(2024);
  const cut: ForestTree[] = [];
  const wild: ForestTree[] = [];
  const N = 22;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + rnd() * 0.25;
    const r = 8 + rnd() * 1.6;
    cut.push({ id: i, x: Math.cos(a) * r * 1.15, y: Math.sin(a) * r * 0.9, size: 0.85 + rnd() * 0.5 });
  }
  for (let i = 0; i < 70; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 11.4 + rnd() * 9;
    wild.push({ id: 100 + i, x: Math.cos(a) * r * 1.15, y: Math.sin(a) * r * 0.9, size: 0.9 + rnd() * 0.7 });
  }
  return { cut, wild };
}

const T = makeTrees();
/** The trees that can be felled (they grow back after FOREST.regrowDays). */
export const CUT_TREES = T.cut;
/** Trees that only fill the background. */
export const WILD_TREES = T.wild;
export const TREE_BY_ID: Record<number, ForestTree> = Object.fromEntries(CUT_TREES.map((t) => [t.id, t]));

/** Where a woodcutter stands to fell a tree: on the clearing's side of the trunk. */
export function standByTree(t: ForestTree): Spot {
  const d = Math.hypot(t.x, t.y) || 1;
  return { x: t.x - (t.x / d) * 0.9, y: t.y - (t.y / d) * 0.9 };
}
