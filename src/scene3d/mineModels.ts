// Models of the mine: ore veins in the cave wall and the pieces that stand on the floor (ore wagon, bedroll,
// crushing stone, lantern, prop). Each piece is centred on its footprint with its front towards +z (turned by the
// scene for its rot); piles of ore and rubble are shown as many as the state says.

import * as THREE from 'three';
import { MINE_ORES, type MineKind, type MineOre, type Vein } from '../game/mineMap';
import { bedrollModel } from './forestModels';
import { box, cyl, mat, rock } from './models';
import { PAL, seeded } from './palette';

/** How many chunks of each ore the wagon and the stone can show. */
export const HEAP = 14;
export const RUBBLE = 6;

/** Body colour and fleck colour of each ore: green-stained copper, pale tin, black coal. */
export const ORE_LOOK: Record<MineOre, { body: string; fleck: string; glow?: string }> = {
  copper_ore: { body: '#5a5148', fleck: '#3fa57a', glow: '#1f6a4a' },
  tin: { body: '#58575a', fleck: '#c9ced1', glow: '#5a6068' },
  coal: { body: '#2a2724', fleck: '#0d0b0a' },
  iron_ore: { body: '#4a3b34', fleck: '#8a4a2c', glow: '#5a2a16' },
};

/** A lump of rock with ore flecks, for veins, loads and heaps. */
function chunk(ore: MineOre, r: number, rnd: () => number) {
  const look = ORE_LOOK[ore];
  const m = rock(r, mat(look.body, 0.95), rnd);
  const fleck = mat(look.fleck, ore === 'coal' ? 0.3 : 0.6, ore === 'coal' ? 0.2 : 0.3, look.glow);
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(new THREE.OctahedronGeometry(r * 0.28, 0), fleck);
    const a = rnd() * Math.PI * 2;
    f.position.set(Math.cos(a) * r * 0.75, (rnd() - 0.2) * r * 0.5, Math.sin(a) * r * 0.75);
    m.add(f);
  }
  return m;
}

/** One ore chunk as a miner carries it. */
export const loadChunk = (ore: MineOre) => chunk(ore, 0.2, seeded(ore.length));

/** A vein in the wall: a big face with flecks of ore, and the rubble of it once worked out. Placed on its spot, turned to the cave. */
export function veinModel(v: Vein) {
  const g = new THREE.Group();
  const rnd = seeded(v.id + 40);
  const face = new THREE.Group();
  // the player turns the camera: every face stays below a miner's shoulder so none can hide him
  const low = 0.4;
  const look = ORE_LOOK[v.ore];
  const wall = rock(1.1 * v.size, mat('#5a534b', 1), rnd);
  wall.position.y = 0.6;
  wall.scale.y = 1.7 * low;
  face.add(wall);
  for (let i = 0; i < 4; i++) {
    const c = chunk(v.ore, 0.46 * v.size, rnd);
    c.position.set((rnd() - 0.5) * 1.2, (0.3 + rnd() * 1.1) * low, 0.6 + rnd() * 0.2);
    face.add(c);
  }
  // a seam of ore running across the face
  const seam = box(1.6 * v.size, 0.14, 0.14, mat(look.fleck, 0.5, 0.3, look.glow), 0, (0.9 + rnd() * 0.3) * low, 0.85);
  seam.rotation.z = (rnd() - 0.5) * 0.7;
  face.add(seam);
  const spent = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const c = rock(0.2 + rnd() * 0.15, mat('#3b3631', 1), rnd);
    c.position.set((rnd() - 0.5) * 1.3, 0.1, 0.2 + rnd() * 0.6);
    spent.add(c);
  }
  spent.visible = false;
  g.add(face, spent);
  g.position.set(v.x, 0, v.y);
  g.rotation.y = Math.atan2(-v.x, -v.y);
  return { group: g, face, spent };
}

/** The ore wagon on two short rails; ore heaps (one per kind) show as much as the cart holds. */
export function wagonModel() {
  const g = new THREE.Group();
  const wood = mat(PAL.wood);
  const iron = mat(PAL.metalDark, 0.5, 0.7);
  for (const z of [-0.5, 0.5]) g.add(box(2.2, 0.06, 0.1, iron, 0, 0.0, z * 1.3));
  for (let i = 0; i < 6; i++) g.add(box(0.1, 0.05, 1.6, mat(PAL.woodDark), -1 + i * 0.4, -0.03));
  // the box, narrower at the bottom
  g.add(box(1.7, 0.1, 1.0, mat(PAL.woodDark), 0, 0.3));
  g.add(box(1.7, 0.46, 0.08, wood, 0, 0.36, 0.5), box(1.7, 0.46, 0.08, wood, 0, 0.36, -0.5));
  g.add(box(0.08, 0.46, 1.0, wood, -0.85, 0.36), box(0.08, 0.46, 1.0, wood, 0.85, 0.36));
  g.add(box(1.76, 0.05, 0.1, iron, 0, 0.8, 0.5), box(1.76, 0.05, 0.1, iron, 0, 0.8, -0.5));
  for (const x of [-0.6, 0.6]) {
    for (const z of [-0.65, 0.65]) {
      const w = cyl(0.2, 0.2, 0.08, iron, 10);
      w.rotation.x = Math.PI / 2;
      w.position.set(x, 0.2, z);
      g.add(w);
    }
  }
  const heap: Record<MineOre, THREE.Mesh[]> = { copper_ore: [], tin: [], coal: [], iron_ore: [] };
  const rnd = seeded(8);
  MINE_ORES.forEach((ore, k) => {
    for (let i = 0; i < HEAP; i++) {
      const c = chunk(ore, 0.17, rnd);
      c.position.set(-0.63 + k * 0.42 + (rnd() - 0.5) * 0.2, 0.72 + Math.floor(i / 5) * 0.16, -0.32 + (i % 5) * 0.16);
      c.visible = false;
      heap[ore].push(c);
      g.add(c);
    }
  });
  return { group: g, heap };
}

/** A crushing stone: a flat slab with a stone-breaker's hammer; loads of rock lie beside it. */
export function crusherModel() {
  const g = new THREE.Group();
  const slab = box(1.4, 0.3, 0.8, mat(PAL.stoneLight), 0, 0);
  g.add(slab, box(1.1, 0.04, 0.6, mat(PAL.stone), 0, 0.3));
  const hammer = new THREE.Group();
  hammer.add(box(0.06, 0.6, 0.06, mat(PAL.wood), 0, 0), box(0.3, 0.16, 0.16, mat(PAL.metalMid, 0.45, 0.75), 0, 0.5));
  hammer.position.set(0.45, 0.34, 0.1);
  hammer.rotation.z = -1.2;
  g.add(hammer);
  const rnd = seeded(21);
  const rubble: Record<MineOre, THREE.Mesh[]> = { copper_ore: [], tin: [], coal: [], iron_ore: [] };
  MINE_ORES.forEach((ore, k) => {
    for (let i = 0; i < RUBBLE; i++) {
      const c = chunk(ore, 0.2, rnd);
      c.position.set(-0.52 + k * 0.35 + (rnd() - 0.5) * 0.12, 0.12 + Math.floor(i / 3) * 0.24, -0.75 - (i % 3) * 0.26);
      c.visible = false;
      rubble[ore].push(c);
      g.add(c);
    }
  });
  return { group: g, rubble };
}

/** A hanging oil lamp on a post (the light itself is the scene's). */
export function lanternModel() {
  const g = new THREE.Group();
  g.add(box(0.08, 1.3, 0.08, mat(PAL.woodDark), 0, 0), box(0.4, 0.06, 0.06, mat(PAL.woodDark), 0.16, 1.3));
  g.add(box(0.2, 0.2, 0.2, mat(PAL.metalDark, 0.5, 0.6), 0.32, 1.02));
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 6), mat('#ffb050', 0.6, 0, '#ff8a20'));
  flame.position.set(0.32, 1.12, 0);
  g.add(flame);
  return { group: g, flame };
}

/** A prop: two posts and a cap beam. */
export function propModel() {
  const g = new THREE.Group();
  const w = mat(PAL.wood);
  g.add(box(0.14, 1.9, 0.14, w, -0.38, 0), box(0.14, 1.9, 0.14, w, 0.38, 0), box(1.1, 0.16, 0.2, mat(PAL.woodDark), 0, 1.85));
  const brace = box(0.08, 0.7, 0.08, w, 0, 0);
  brace.position.set(-0.2, 1.5, 0);
  brace.rotation.z = 0.8;
  g.add(brace);
  return { group: g };
}

export function minePiece(kind: MineKind) {
  switch (kind) {
    case 'cart':
      return wagonModel();
    case 'bedroll':
      return { group: bedrollModel() };
    case 'sorter':
      return crusherModel();
    case 'lantern':
      return lanternModel();
    case 'prop':
      return propModel();
  }
}
