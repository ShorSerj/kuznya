// The forest location: a clearing with a cart, a bedroll, a chopping block and a sawhorse,
// ringed by trees. Pure data in world units (1 = one tile), the clearing's middle is (0, 0).
// The rules (state/forest.ts) walk woodcutters between these spots; the scene (forest3d.ts) draws them.

export interface Spot {
  x: number;
  y: number;
}

/** Where each thing stands (centre) and where a woodcutter stands to use it. */
export const FOREST_SPOTS = {
  cart: { x: 0.5, y: -3.2 },
  bedroll: { x: -4.2, y: 1.2 },
  block: { x: 3.8, y: 1.0 },
  sawhorse: { x: -0.6, y: 3.6 },
} as const;

/** Woodcutters stand at this offset from a thing's centre (each side, so two do not stack). */
export const STAND: Record<keyof typeof FOREST_SPOTS, Spot> = {
  cart: { x: 0, y: 1.3 },
  bedroll: { x: 0, y: 1.1 },
  block: { x: -0.9, y: 0.4 },
  sawhorse: { x: 0.2, y: -1.1 },
};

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

/** The spot beside a thing where a woodcutter stands. */
export function standAt(k: keyof typeof FOREST_SPOTS, slot = 0): Spot {
  const c = FOREST_SPOTS[k];
  const o = STAND[k];
  // a second woodcutter stands a little to the side
  return { x: c.x + o.x + slot * 0.7, y: c.y + o.y };
}

/** Where a woodcutter stands to fell a tree: on the clearing's side of the trunk. */
export function standByTree(t: ForestTree): Spot {
  const d = Math.hypot(t.x, t.y) || 1;
  return { x: t.x - (t.x / d) * 0.9, y: t.y - (t.y / d) * 0.9 };
}
