// Muted colours shared by the models (the old pixel-art palette) and a seeded PRNG
// so random details (stones, logs) come out the same on every load.

export const PAL = {
  outline: '#1a1410',
  skin: '#d9b38c',
  skinDark: '#b48a66',
  hair: '#4a2f1e',
  leather: '#6b4a2b',
  leatherDark: '#4f361f',
  pants: '#3b3129',
  boots: '#241c16',
  metal: '#9aa0a6',
  metalMid: '#6c7177',
  metalDark: '#43474c',
  wood: '#7a5532',
  woodLight: '#93683f',
  woodDark: '#4d3520',
  ember: '#ff8a3d',
  emberHot: '#ffd08a',
  emberDeep: '#c4482a',
  stone: '#6b645d',
  stoneLight: '#7d756c',
  stoneDark: '#48423d',
  soot: '#2a2420',
  copper: '#c7743c',
  copperDark: '#8f4f26',
  bronze: '#b08a3e',
} as const;

/** Small deterministic PRNG. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Woodcutters wear a green-and-brown flannel. */
export const SHIRT_LUMBER = '#4f6a3a';
export const SHIRT_MINER = '#5d5a52';
/** Shirt colours: the player's rust red, hired smiths' olive. The scene and the portraits share them. */
export const SHIRT_PLAYER = '#9c4a24';
export const SHIRT_HIRED = '#5f6b3a';
export const shirtOf = (isPlayer: boolean) => (isPlayer ? SHIRT_PLAYER : SHIRT_HIRED);
/** Helpers wear an ochre shirt (no apron, a sack on the back: room.ts smithModel). */
export const SHIRT_HELPER = '#7a6a3e';
/** Engineers wear a teal coat (Ser's sample). */
export const SHIRT_ENGINEER = '#2f6b66';
/** Shirt of a worker or a candidate, by who he is. */
export const shirtFor = (p: { isPlayer?: boolean; role?: string }) => (p.role === 'helper' ? SHIRT_HELPER : p.role === 'engineer' ? SHIRT_ENGINEER : p.role === 'lumberjack' ? SHIRT_LUMBER : p.role === 'miner' ? SHIRT_MINER : shirtOf(!!p.isPlayer));
