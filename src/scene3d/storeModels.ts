// Storages for one material in 3D, showing the stock piece by piece:
// ingots on a low pallet in a carved frame, split logs on an iron rack, ore, coal and tin in a
// big 3x3 crate; the chest for goods.
// Built for rot 0, centred on the tile, work side towards +z.

import * as THREE from 'three';
import type { ItemId } from '../game/data';
import { PAL, seeded } from './palette';
import { box, cyl, itemColor, mat, rock } from './models';

/** How many ingots a pallet shows: two layers of 5 x 3, one per ingot up to a full storage. */
export const PALLET_SLOTS = 30;
/** A level-2 pallet stacks four layers. */
export const PALLET_SLOTS_2 = 60;
/** How many log ends a rack shows when full: 4 rows of 4. */
export const RACK_SLOTS = 16;

/** Low pallet with ingots in rows of 5 x 3, two layers: one bar per ingot held. */
export function palletModel(item: ItemId, n: number, lvl2 = false) {
  const g = new THREE.Group();
  const frame = mat(PAL.wood);
  const dark = mat(PAL.woodDark);
  // bed and a raised frame around it
  g.add(box(0.86, 0.04, 0.8, mat('#2e241c')));
  g.add(box(0.9, 0.07, 0.06, frame, 0, 0, -0.4), box(0.9, 0.07, 0.06, frame, 0, 0, 0.4));
  g.add(box(0.06, 0.07, 0.8, frame, -0.42, 0), box(0.06, 0.07, 0.8, frame, 0.42, 0));
  // carving: small dark blocks along the rails
  for (let i = -3; i <= 3; i++) g.add(box(0.05, 0.01, 0.02, dark, i * 0.12, 0.07, 0.4), box(0.05, 0.01, 0.02, dark, i * 0.12, 0.07, -0.4));
  const m = mat(itemColor(item), 0.7, 0.25);
  const shown = Math.max(0, Math.min(lvl2 ? PALLET_SLOTS_2 : PALLET_SLOTS, n));
  for (let i = 0; i < shown; i++) {
    const layer = Math.floor(i / 15);
    const k = i % 15;
    const col = k % 5;
    const row = Math.floor(k / 5);
    // the second layer sits a little off the first, like a hand-laid stack
    const bar = box(0.13, 0.055, 0.2, m);
    bar.position.set(-0.3 + col * 0.15 + (layer % 2) * 0.04, 0.04 + layer * 0.06 + 0.0275, -0.24 + row * 0.24);
    g.add(bar);
  }
  return g;
}

/** Iron rack with logs stacked on it, ends to the front, in rows of 4. */
export function rackModel(logs: number) {
  const g = new THREE.Group();
  const iron = mat('#1b1715', 0.6, 0.6);
  // two end frames: feet, uprights with curled tops, and rails between them
  for (const x of [-0.42, 0.42]) {
    for (const z of [-0.3, 0.3]) {
      g.add(box(0.04, 0.55, 0.04, iron, x, 0, z));
      const curl = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 4, 8, Math.PI * 1.4), iron);
      curl.position.set(x + (x < 0 ? -0.03 : 0.03), 0.57, z);
      curl.rotation.y = Math.PI / 2;
      g.add(curl);
    }
    g.add(box(0.05, 0.04, 0.66, iron, x, 0.08));
  }
  for (const z of [-0.3, 0.3]) g.add(box(0.88, 0.04, 0.04, iron, 0, 0.08, z));
  const rnd = seeded(5);
  const bark = mat(PAL.woodDark);
  const ends = mat('#c9a26b');
  // rows of 4, every other one shifted half a log, like a laid woodpile
  const shown = Math.max(0, Math.min(RACK_SLOTS, logs));
  for (let i = 0; i < shown; i++) {
    const r = Math.floor(i / 4);
    const c = i % 4;
    const log = cyl(0.085, 0.085, 0.66, bark, 6);
    // the cut ends: a lighter disc on each end of the log
    for (const z of [-0.331, 0.331]) {
      const end = cyl(0.077, 0.077, 0.004, ends, 6);
      end.position.y = z;
      log.add(end);
    }
    log.rotation.x = Math.PI / 2;
    log.rotation.y = rnd() * 0.6;
    log.position.set(-0.27 + c * 0.17 + (r % 2) * 0.05, 0.19 + r * 0.15, (rnd() - 0.5) * 0.04);
    g.add(log);
  }
  return g;
}

/** Wooden chest with iron bands and a brass lock; the lid opens a little when it holds goods (fill 0 empty, 1 some, 2 full). */
// box() takes the base height, not the centre
export function chestModel(fill: 0 | 1 | 2) {
  const g = new THREE.Group();
  const wood = mat(PAL.wood);
  const iron = mat(PAL.metalDark, 0.55, 0.7);
  const body = box(0.78, 0.36, 0.5, wood);
  body.castShadow = true;
  g.add(body);
  g.add(box(0.72, 0.02, 0.44, mat('#120d0a'), 0, 0.345, 0));
  // goods glint inside when the lid is up
  if (fill > 0) {
    g.add(box(0.2, 0.04, 0.08, mat(PAL.metal, 0.4, 0.8), -0.15, 0.35, 0.05));
    g.add(box(0.16, 0.04, 0.1, mat(PAL.copper, 0.5, 0.5), 0.14, 0.35, -0.04));
    if (fill > 1) g.add(box(0.14, 0.05, 0.12, mat(PAL.bronze, 0.5, 0.5), 0.02, 0.35, 0.1));
  }
  // the lid hinges at the back edge
  const lid = new THREE.Group();
  lid.position.set(0, 0.36, -0.25);
  lid.rotation.x = -[0, 0.35, 0.6][fill];
  const top = box(0.8, 0.12, 0.52, wood, 0, 0, 0.25);
  top.castShadow = true;
  lid.add(top);
  for (const x of [-0.26, 0.26]) lid.add(box(0.07, 0.13, 0.53, iron, x, -0.005, 0.25));
  g.add(lid);
  for (const x of [-0.26, 0.26]) g.add(box(0.07, 0.36, 0.51, iron, x));
  // lock plate on the front, the work side
  g.add(box(0.12, 0.12, 0.02, mat('#c9a24a', 0.4, 0.8), 0, 0.24, 0.26));
  return g;
}

/**
 * «Окно выдачи», two tiles of the right wall: a piece of wall with an open window, a counter sill inside,
 * the shutters swung out and a striped awning over the street. The smith stands in front (+z); the
 * traders come to the other side (-z, outside the room, which has no right wall of its own).
 * `fill` 0..2: nothing, a few, many pieces on the sill.
 */
export function showcaseModel(fill: 0 | 1 | 2) {
  const g = new THREE.Group();
  const wood = mat(PAL.wood);
  const dark = mat(PAL.woodDark);
  const light = mat(PAL.woodLight);
  const wall = mat('#54473b');
  const H = 2.4;
  const wz = -0.65;
  // the wall: under the window, the jambs, the lintel
  const under = box(2.0, 0.8, 0.3, wall, 0, 0, wz);
  under.castShadow = true;
  g.add(under);
  for (const x of [-0.9, 0.9]) {
    const jamb = box(0.2, H, 0.3, wall, x, 0, wz);
    jamb.castShadow = true;
    g.add(jamb, box(0.08, 1.1, 0.34, dark, x * 0.88, 0.8, wz));
  }
  g.add(box(2.0, 0.5, 0.3, wall, 0, H - 0.5, wz), box(1.7, 0.08, 0.34, dark, 0, 1.9, wz));
  // dull daylight of the street through the opening
  g.add(box(1.6, 1.1, 0.02, mat('#6f8494', 1, 0, '#4a5a66'), 0, 0.8, wz - 0.45));
  // the counter: planked front inside, a broad sill the pieces lie on
  g.add(box(1.6, 0.8, 0.22, wood, 0, 0, -0.39));
  for (const x of [-0.5, 0, 0.5]) g.add(box(0.03, 0.76, 0.02, dark, x, 0.02, -0.27));
  g.add(box(1.8, 0.07, 0.62, light, 0, 0.8, -0.5));
  // shutters swung out on the street side
  for (const sx of [-1, 1]) {
    const sh = box(0.05, 1.05, 0.5, wood, sx * 0.95, 0.82, wz - 0.4);
    sh.rotation.y = sx * 0.5;
    g.add(sh);
  }
  // an awning in two colours over the window, slanting toward the street
  const awning = new THREE.Group();
  awning.position.set(0, 2.0, wz - 0.15);
  awning.rotation.x = -0.45;
  const red = mat('#8c3a2a');
  const cloth = mat('#cbb98f');
  for (let i = 0; i < 6; i++) awning.add(box(0.32, 0.03, 0.5, i % 2 ? cloth : red, -0.8 + i * 0.32, 0, -0.25));
  g.add(awning);
  // goods laid out on the counter
  const pieces: [number, string][] = [
    [-0.6, PAL.metal],
    [-0.25, PAL.copper],
    [0.15, PAL.bronze],
    [0.5, PAL.metal],
    [0.75, PAL.copper],
  ];
  pieces.slice(0, fill === 0 ? 0 : fill === 1 ? 2 : 5).forEach(([x, c], i) => {
    const p = box(0.22, 0.04, 0.09, mat(c, 0.45, 0.7), x, 0.87, -0.45 + (i % 2) * 0.14);
    p.rotation.y = (i % 3) * 0.4 - 0.4;
    g.add(p);
  });
  return g;
}

/** Pieces a full ore crate shows heaped on top of its bed. */
const CRATE_PIECES = 60;

/**
 * Ore, coal or tin: a big open crate of planks on 3 x 3 tiles (Ser: in life such bins were big),
 * iron-bound corners, the front wall lower so the heap shows. `fill` 0..1 raises the bed and the heap.
 */
export function crateModel(item: ItemId, fill: number) {
  const g = new THREE.Group();
  const w = mat(PAL.wood);
  const d = mat(PAL.woodDark);
  const iron = mat(PAL.metalDark, 0.6, 0.5);
  const S = 2.8;
  const H = 0.9;
  g.add(box(S, 0.08, S, d));
  // walls of stacked planks with thin gaps; the front (+z, work side) stands two planks high
  const plank = 0.28;
  for (let i = 0; i < 3; i++) {
    const y = 0.08 + i * (plank + 0.02);
    g.add(box(S, plank, 0.08, w, 0, y, -S / 2 + 0.04));
    g.add(box(0.08, plank, S, w, -S / 2 + 0.04, y), box(0.08, plank, S, w, S / 2 - 0.04, y));
    if (i < 2) g.add(box(S, plank, 0.08, w, 0, y, S / 2 - 0.04));
  }
  // corner posts with iron caps, and a middle post on each long side
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const front = z > 0;
    const h = front ? 0.7 : H + 0.06;
    g.add(box(0.16, h, 0.16, d, (x * (S - 0.16)) / 2, 0, (z * (S - 0.16)) / 2));
    g.add(box(0.18, 0.05, 0.18, iron, (x * (S - 0.16)) / 2, h, (z * (S - 0.16)) / 2));
  }
  g.add(box(0.12, H, 0.12, d, 0, 0, -S / 2 + 0.06));
  g.add(box(0.12, H, 0.12, d, -S / 2 + 0.06, 0, 0), box(0.12, H, 0.12, d, S / 2 - 0.06, 0, 0));
  // iron bands round the walls
  g.add(box(S + 0.02, 0.05, 0.1, iron, 0, 0.3, -S / 2 + 0.04), box(S + 0.02, 0.05, 0.1, iron, 0, 0.3, S / 2 - 0.04));
  g.add(box(0.1, 0.05, S + 0.02, iron, -S / 2 + 0.04, 0.3), box(0.1, 0.05, S + 0.02, iron, S / 2 - 0.04, 0.3));
  if (fill <= 0) return g;
  // the bed of material rises with the stock, a heap of pieces lies on it, higher in the middle
  const m = mat(itemColor(item), item === 'tin' ? 0.45 : 0.95, item === 'tin' ? 0.5 : 0);
  const bed = 0.1 + 0.5 * fill;
  g.add(box(S - 0.2, bed - 0.08, S - 0.2, m, 0, 0.08));
  const rnd = seeded(item.length * 31 + 7);
  const n = Math.round(CRATE_PIECES * fill);
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * 1.15;
    const p = item === 'tin' ? box(0.2, 0.07, 0.1, m) : rock(0.1 + rnd() * 0.06, m, rnd);
    if (item === 'tin') p.rotation.y = rnd() * Math.PI;
    p.position.set(Math.cos(a) * r, bed + (1.15 - r) * 0.22 * fill, Math.sin(a) * r);
    g.add(p);
  }
  return g;
}
