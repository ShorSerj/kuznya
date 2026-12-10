// Low-poly models built from primitives: stations, room and smiths.
// Muted palette (palette.ts); flat shading so faces read like cut stone and planks.

import * as THREE from 'three';
import type { ItemId } from '../game/data';
import { PAL, seeded } from './palette';

const mats = new Map<string, THREE.MeshStandardMaterial>();
/** Shared flat-shaded material per colour (and roughness/metalness). */
export function mat(color: string, rough = 0.9, metal = 0, emissive?: string) {
  const key = `${color}|${rough}|${metal}|${emissive ?? ''}`;
  let m = mats.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, flatShading: true });
    if (emissive) {
      m.emissive.set(emissive);
      m.emissiveIntensity = 1.5;
    }
    mats.set(key, m);
  }
  return m;
}

const IRON = () => mat(PAL.metalDark, 0.55, 0.7);
export const IRON_LIGHT = () => mat(PAL.metalMid, 0.45, 0.75);

/** A box mesh with its base at y (so stacking reads like building). */
export function box(w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y + h / 2, z);
  b.castShadow = b.receiveShadow = true;
  return b;
}

export function cyl(rt: number, rb: number, h: number, m: THREE.Material, seg = 7) {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  c.castShadow = c.receiveShadow = true;
  return c;
}

export function rock(r: number, m: THREE.Material, rnd: () => number) {
  const g = new THREE.DodecahedronGeometry(r, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.8 + rnd() * 0.4), p.getY(i) * 0.7, p.getZ(i) * (0.8 + rnd() * 0.4));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, m);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// ---------- stations: built for rot 0, centred on the footprint, work side towards +z ----------

/** Forge: stone hearth, coal bed (returned to animate its glow), hood and chimney. */
export function forgeModel(bellows: boolean) {
  const g = new THREE.Group();
  const stone = mat(PAL.stone);
  const dark = mat(PAL.stoneDark);
  g.add(box(1.8, 0.7, 0.85, stone, 0, 0, -0.02));
  // uneven rim of stones around the bed
  const rnd = seeded(7);
  for (let i = 0; i < 9; i++) {
    const s = rock(0.11, i % 2 ? dark : stone, rnd);
    const a = (i / 9) * Math.PI * 2;
    s.position.set(Math.cos(a) * 0.48, 0.74, Math.sin(a) * 0.24);
    g.add(s);
  }
  const coals = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 9), mat('#ff7a2e', 0.8, 0, '#ff5a1a'));
  coals.scale.z = 0.5;
  coals.position.set(0, 0.72, 0);
  g.add(coals);
  // hood and chimney at the back
  const hood = cyl(0.12, 0.5, 0.55, dark, 4);
  hood.rotation.y = Math.PI / 4;
  hood.scale.set(1.6, 1, 0.8);
  hood.position.set(0, 1.55, -0.22);
  g.add(hood);
  const chim = box(0.32, 1.1, 0.32, mat(PAL.soot), 0, 1.8, -0.22);
  g.add(chim);
  g.add(box(0.12, 0.85, 0.12, dark, -0.55, 0.7, -0.3), box(0.12, 0.85, 0.12, dark, 0.55, 0.7, -0.3));
  if (bellows) {
    const b = new THREE.Group();
    b.add(box(0.5, 0.08, 0.32, mat(PAL.wood)), box(0.46, 0.14, 0.3, mat(PAL.leatherDark), 0, 0.08));
    b.add(box(0.5, 0.06, 0.32, mat(PAL.wood), 0, 0.22));
    b.position.set(1.05, 0.35, -0.1);
    b.rotation.z = 0.25;
    g.add(b);
  }
  return { group: g, coals };
}

/**
 * Smelter, 2x2 tiles: a big tapered clay shaft furnace taller than a man on a stone plinth, a glowing
 * tap hole at the front (returned to animate its glow), a channel down to the ingot moulds,
 * a clay pipe for the blast and a basket of ore and coal for charging.
 */
export function smelterModel(bellows: boolean, lined = false) {
  const g = new THREE.Group();
  // a lined smelter is plastered with pale fireclay (chamotte) and bound with iron hoops
  const clay = mat(lined ? '#c2a47c' : '#8a5a3c');
  const clayDark = mat('#6a4330');
  const stoneDark = mat(PAL.stoneDark);
  g.add(box(1.7, 0.18, 1.5, stoneDark, 0, 0, -0.15));
  const shaft = cyl(0.42, 0.68, 1.9, clay, 10);
  shaft.position.set(0, 0.18 + 0.95, -0.25);
  g.add(shaft);
  // clay hoops that bind the shaft
  for (const [y, r] of [[0.7, 0.62], [1.35, 0.52]] as const) {
    const hoop = cyl(r, r, 0.07, clayDark, 10);
    hoop.position.set(0, y, -0.25);
    g.add(hoop);
  }
  if (lined) {
    // a ring of firebricks round the foot and iron bands over the plaster
    const brick = cyl(0.72, 0.74, 0.3, mat('#a8553a'), 10);
    brick.position.set(0, 0.33, -0.25);
    g.add(brick);
    for (const [y, r] of [[1.0, 0.57], [1.7, 0.47]] as const) {
      const band = cyl(r, r, 0.05, IRON(), 10);
      band.position.set(0, y, -0.25);
      g.add(band);
    }
  }
  // soot-black throat at the top, where ore and coal go in
  const rim = cyl(0.46, 0.46, 0.1, clayDark, 10);
  rim.position.set(0, 2.13, -0.25);
  g.add(rim);
  const throat = cyl(0.3, 0.3, 0.02, mat(PAL.soot), 10);
  throat.position.set(0, 2.19, -0.25);
  g.add(throat);
  // the tap hole: molten copper shows through it
  const coals = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.08), mat('#ff7030', 0.8, 0, '#ff5010'));
  coals.position.set(0, 0.36, 0.38);
  g.add(coals);
  g.add(box(0.42, 0.08, 0.14, clayDark, 0, 0.47, 0.38));
  // channel from the tap hole down to two ingot moulds at the front edge
  g.add(box(0.14, 0.05, 0.4, clayDark, 0, 0.18, 0.6));
  for (const x of [-0.22, 0.22]) {
    g.add(box(0.32, 0.07, 0.18, IRON(), x, 0, 0.82), box(0.24, 0.04, 0.1, mat(PAL.copper, 0.5, 0.6), x, 0.05, 0.82));
  }
  // clay pipe into the side for the blast
  const pipe = cyl(0.07, 0.07, 0.5, clayDark, 6);
  pipe.rotation.z = Math.PI / 2;
  pipe.position.set(-0.75, 0.5, -0.25);
  g.add(pipe);
  if (bellows) {
    // a pair of big leather bellows worked by hand
    for (const z of [-0.5, 0.02]) {
      const b = new THREE.Group();
      b.add(box(0.3, 0.06, 0.42, mat(PAL.wood)), box(0.28, 0.14, 0.4, mat(PAL.leatherDark), 0, 0.06));
      b.add(box(0.3, 0.05, 0.42, mat(PAL.wood), 0, 0.2));
      b.position.set(-0.68, 0.18, z);
      g.add(b);
    }
  }
  // basket of ore and coal on the right, ready to charge
  const basket = cyl(0.22, 0.17, 0.32, mat(PAL.woodLight), 8);
  basket.position.set(0.66, 0.34, 0.2);
  g.add(basket);
  const rnd = seeded(11);
  for (let i = 0; i < 5; i++) {
    const r = rock(0.07, i % 2 ? mat(PAL.soot) : mat('#5d6b5a'), rnd);
    r.position.set(0.66 + (rnd() - 0.5) * 0.22, 0.52, 0.2 + (rnd() - 0.5) * 0.22);
    g.add(r);
  }
  return { group: g, coals };
}

export function anvilModel() {
  const g = new THREE.Group();
  const stump = cyl(0.28, 0.32, 0.45, mat(PAL.woodDark), 8);
  stump.position.y = 0.225;
  g.add(stump);
  g.add(box(0.26, 0.12, 0.2, IRON(), 0, 0.45), box(0.14, 0.12, 0.14, IRON(), 0, 0.57));
  const top = box(0.44, 0.13, 0.22, IRON_LIGHT(), -0.04, 0.69);
  g.add(top);
  const horn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 6), IRON_LIGHT());
  horn.rotation.z = -Math.PI / 2;
  horn.position.set(0.31, 0.76, 0);
  horn.castShadow = true;
  g.add(horn);
  // a pair of tongs leaning on the stump
  const tong = box(0.03, 0.5, 0.03, IRON(), -0.3, 0, 0.12);
  tong.rotation.z = 0.25;
  g.add(tong);
  return g;
}

export function workbenchModel() {
  const g = new THREE.Group();
  const wood = mat(PAL.wood);
  const dark = mat(PAL.woodDark);
  g.add(box(1.8, 0.1, 0.7, mat(PAL.woodLight), 0, 0.72));
  for (const [x, z] of [[-0.8, -0.27], [0.8, -0.27], [-0.8, 0.27], [0.8, 0.27]]) g.add(box(0.1, 0.72, 0.1, dark, x, 0, z));
  g.add(box(1.6, 0.06, 0.55, wood, 0, 0.22));
  // vise, a plank, handles, a hammer
  g.add(box(0.2, 0.16, 0.14, IRON(), 0.7, 0.82, 0.22), box(0.04, 0.04, 0.24, IRON_LIGHT(), 0.7, 0.9, 0.3));
  g.add(box(0.7, 0.05, 0.18, mat('#a07848'), -0.3, 0.82, -0.05));
  for (let i = 0; i < 3; i++) {
    const h = cyl(0.025, 0.025, 0.32, dark, 5);
    h.rotation.z = Math.PI / 2;
    h.position.set(-0.4 + i * 0.12, 0.86, 0.18);
    g.add(h);
  }
  g.add(box(0.06, 0.06, 0.3, IRON(), 0.25, 0.82, 0.05));
  // tools hanging on a back board
  g.add(box(1.6, 0.55, 0.05, dark, 0, 0.95, -0.33));
  for (let i = 0; i < 4; i++) g.add(box(0.05, 0.3, 0.04, i % 2 ? IRON() : mat(PAL.wood), -0.5 + i * 0.32, 1.1, -0.29));
  return g;
}

/** Drafting table: a slanted board with a pinned sheet, a ruler and a candle. */
export function draftingModel() {
  const g = new THREE.Group();
  const dark = mat(PAL.woodDark);
  for (const [x, z] of [[-0.8, -0.25], [0.8, -0.25], [-0.8, 0.2], [0.8, 0.2]]) g.add(box(0.09, 0.78, 0.09, dark, x, 0, z));
  // the board is high at the back and low at the front, where the drafter stands
  const board = new THREE.Group();
  board.add(box(1.8, 0.06, 0.7, mat(PAL.woodLight)));
  board.add(box(1.0, 0.01, 0.5, mat('#e8dcc8'), -0.2, 0.06, 0));
  board.add(box(0.5, 0.012, 0.02, mat('#6b5a48'), -0.25, 0.07, -0.05));
  board.add(box(0.02, 0.012, 0.3, mat('#9c4a24'), -0.1, 0.07, 0));
  board.add(box(0.6, 0.02, 0.05, IRON_LIGHT(), 0.55, 0.06, -0.1));
  board.position.set(0, 0.8, 0);
  board.rotation.x = 0.35;
  g.add(board);
  g.add(box(1.8, 0.05, 0.06, dark, 0, 0.68, 0.34)); // ledge at the low edge
  const candle = cyl(0.04, 0.04, 0.16, mat('#e8dcc8'));
  candle.position.set(0.75, 1.0, -0.28);
  g.add(candle, box(0.02, 0.04, 0.02, mat(PAL.emberHot, 0.9, 0, PAL.ember), 0.75, 1.08, -0.28));
  return g;
}

/** Water barrel: oak staves, iron hoops, water inside. */
export function barrelModel() {
  const g = new THREE.Group();
  const body = cyl(0.3, 0.27, 0.7, mat(PAL.wood), 12);
  body.position.y = 0.35;
  body.castShadow = true;
  g.add(body);
  for (const y of [0.12, 0.35, 0.6]) {
    const hoop = cyl(0.305, 0.305, 0.04, IRON(), 12);
    hoop.position.y = y;
    g.add(hoop);
  }
  const top = cyl(0.27, 0.27, 0.01, mat('#2f4a52', 0.15, 0), 12);
  top.position.y = 0.66;
  g.add(top);
  return g;
}

/** Grindstone: a stone wheel in an oak frame over a water trough, with a crank handle. */
export function grindstoneModel() {
  const g = new THREE.Group();
  const wood = mat(PAL.wood);
  const dark = mat(PAL.woodDark);
  g.add(box(0.8, 0.12, 0.3, dark, 0, 0.18, 0), box(0.8, 0.04, 0.3, mat('#2f4a52', 0.15, 0), 0, 0.3, 0));
  for (const x of [-0.34, 0.34]) {
    g.add(box(0.08, 0.7, 0.08, wood, x, 0, 0.1), box(0.08, 0.7, 0.08, wood, x, 0, -0.1));
    g.add(box(0.08, 0.08, 0.28, wood, x, 0.6, 0));
  }
  g.add(box(0.7, 0.05, 0.05, wood, 0, 0.1, 0.1), box(0.7, 0.05, 0.05, wood, 0, 0.1, -0.1));
  const wheel = cyl(0.3, 0.3, 0.12, mat(PAL.stoneLight, 0.95), 14);
  wheel.rotation.z = Math.PI / 2;
  wheel.position.y = 0.55;
  g.add(wheel);
  const axle = cyl(0.025, 0.025, 0.86, IRON(), 6);
  axle.rotation.z = Math.PI / 2;
  axle.position.y = 0.55;
  g.add(axle);
  const arm = box(0.04, 0.3, 0.04, IRON(), 0.45, 0.55, 0);
  arm.position.set(0.45, 0.55 + 0.1, 0);
  g.add(arm, box(0.12, 0.05, 0.05, wood, 0.45, 0.82, 0));
  return g;
}

const MAT_COLOR: Record<string, string> = {
  copper_ore: '#8a5a3c',
  coal: '#2b2522',
  wood: '#8a5a32',
  tin: '#a9b0b6',
  iron_ore: '#6b4a3a',
  iron_bloom: '#6f7377',
  iron_bar: '#8a9096',
  copper_ingot: '#c7743c',
  bronze_ingot: '#b08a3e',
};
export const itemColor = (item: ItemId) => MAT_COLOR[item] ?? PAL.metalMid;

/** A heap of one material, size 0..1 of a full store. */
function pile(item: ItemId, fill: number, seed: number) {
  const g = new THREE.Group();
  const rnd = seeded(seed);
  const n = Math.round(fill * 12);
  const m = mat(itemColor(item), item.endsWith('ingot') || item === 'tin' ? 0.4 : 0.95, item.endsWith('ingot') ? 0.6 : 0);
  for (let i = 0; i < n; i++) {
    const layer = Math.floor(i / 5);
    const a = i * 2.4;
    const r = 0.12 * (1 - layer * 0.3);
    let piece: THREE.Mesh;
    if (item === 'wood') {
      piece = cyl(0.05, 0.05, 0.42, m, 6);
      piece.rotation.z = Math.PI / 2;
      piece.position.set((rnd() - 0.5) * 0.05, 0.05 + layer * 0.09, -0.12 + (i % 5) * 0.06);
    } else if (item.endsWith('ingot') || item === 'tin') {
      piece = box(0.18, 0.06, 0.08, m);
      piece.position.set(((i % 2) - 0.5) * 0.2, layer * 0.065 + 0.0, ((i % 5) - 2) * 0.1 * 0.5);
    } else {
      piece = rock(0.07, m, rnd);
      piece.position.set(Math.cos(a) * r, 0.05 + layer * 0.08, Math.sin(a) * r);
    }
    g.add(piece);
  }
  return g;
}

export interface Stock {
  ore: number;
  coal: number;
  wood: number;
  ingots: number;
}

/** Shared storage: three open bays (ore, coal, wood) and a rack of ingots along the back. */
export function storageModel(stock: Stock) {
  const g = new THREE.Group();
  const wood = mat(PAL.woodDark);
  g.add(box(2.8, 0.06, 0.7, mat(PAL.wood), 0, 0.02));
  for (const x of [-1.4, -0.47, 0.47, 1.4]) g.add(box(0.06, 0.35, 0.7, wood, x, 0));
  g.add(box(2.8, 0.35, 0.06, wood, 0, 0, -0.33));
  // ingot rack: a low shelf behind the bays
  g.add(box(2.8, 0.05, 0.25, mat(PAL.wood), 0, 0.55, -0.38));
  for (const x of [-1.35, 1.35]) g.add(box(0.06, 0.55, 0.06, wood, x, 0, -0.45));
  const fill = (n: number) => Math.min(1, n / 20);
  const heaps: [ItemId, number, number][] = [['copper_ore', stock.ore, -0.93], ['coal', stock.coal, 0], ['wood', stock.wood, 0.93]];
  for (const [item, n, x] of heaps) {
    const p = pile(item, fill(n), x * 10 + 3);
    p.position.set(x, 0.05, 0.02);
    p.scale.setScalar(1.7);
    g.add(p);
  }
  const ing = pile('copper_ingot', fill(stock.ingots), 9);
  ing.position.set(0, 0.6, -0.38);
  ing.scale.set(2.2, 1.3, 1);
  g.add(ing);
  return g;
}
