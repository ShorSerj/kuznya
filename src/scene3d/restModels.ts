// The rest corner in 3D: seats («Места») and food («Еда и напитки»), plus the pieces shown greyed
// as «скоро» in the shop. Built for rot 0, centred on the footprint; the seats face +z. A seat
// fills the back half of its tile, the front half is the gap a worker steps into (Ser's sample);
// smith3d.ts moves a sitting worker back onto the seat.

import * as THREE from 'three';
import type { RestKind } from '../game/data';
import { box, cyl, IRON_LIGHT, mat } from './models';
import { PAL } from './palette';

/** Height of a seat top: smith3d.ts lowers a sitting worker to it. */
export const SEAT_Y = 0.42;
/** Where the seat is from the tile centre along the way it faces: the back half. */
export const SEAT_Z = -0.24;

const RED = () => mat('#7a1f2b', 0.85);
const BLUE = () => mat('#2f5a6e', 0.85);

/** Four square legs under a top of w x d with its underside at h. */
function legs(g: THREE.Group, w: number, d: number, h: number, m: THREE.Material, t = 0.07) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(t, h, t, m, sx * (w / 2 - t), 0, sz * (d / 2 - t)));
}

/** Rough plank bench, two seats. */
function bench() {
  const g = new THREE.Group();
  const wood = mat(PAL.wood);
  g.add(box(1.7, 0.07, 0.38, mat(PAL.woodLight), 0, SEAT_Y - 0.07, SEAT_Z));
  for (const x of [-0.7, 0.7]) g.add(box(0.08, SEAT_Y - 0.07, 0.32, wood, x, 0, SEAT_Z));
  g.add(box(1.4, 0.05, 0.05, mat(PAL.woodDark), 0, 0.12, SEAT_Z));
  return g;
}

/** Three-legged round stool. */
function stool() {
  const g = new THREE.Group();
  const top = cyl(0.22, 0.22, 0.06, mat(PAL.woodLight), 10);
  top.position.set(0, SEAT_Y - 0.03, SEAT_Z);
  g.add(top);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = cyl(0.03, 0.035, SEAT_Y - 0.04, mat(PAL.woodDark), 5);
    leg.position.set(Math.cos(a) * 0.14, (SEAT_Y - 0.04) / 2, SEAT_Z + Math.sin(a) * 0.14);
    leg.rotation.set(Math.sin(a) * 0.15, 0, -Math.cos(a) * 0.15);
    g.add(leg);
  }
  return g;
}

/** Long bench with a back rest, three seats. */
function backbench() {
  const g = new THREE.Group();
  const dark = mat(PAL.woodDark);
  g.add(box(2.7, 0.07, 0.4, mat(PAL.woodLight), 0, SEAT_Y - 0.07, SEAT_Z));
  for (const x of [-1.2, 0, 1.2]) g.add(box(0.08, SEAT_Y - 0.07, 0.34, mat(PAL.wood), x, 0, SEAT_Z));
  // back: posts and two rails
  for (const x of [-1.3, 0, 1.3]) g.add(box(0.07, 0.95, 0.07, dark, x, 0, SEAT_Z - 0.2));
  g.add(box(2.68, 0.1, 0.05, mat(PAL.wood), 0, 0.62, SEAT_Z - 0.2), box(2.68, 0.1, 0.05, mat(PAL.wood), 0, 0.82, SEAT_Z - 0.2));
  return g;
}

/** Armchair with a blue cushion. */
function armchair() {
  const g = new THREE.Group();
  const frame = mat(PAL.woodDark);
  const z = SEAT_Z - 0.02;
  g.add(box(0.56, 0.08, 0.5, frame, 0, SEAT_Y - 0.14, z));
  legs(g, 0.56, 0.5, SEAT_Y - 0.14, frame);
  g.children.slice(-4).forEach((c) => (c.position.z += z));
  g.add(box(0.5, 0.08, 0.44, BLUE(), 0, SEAT_Y - 0.06, z));
  g.add(box(0.56, 0.6, 0.08, frame, 0, SEAT_Y - 0.06, z - 0.25), box(0.46, 0.45, 0.06, BLUE(), 0, SEAT_Y + 0.02, z - 0.2));
  for (const x of [-0.28, 0.28]) g.add(box(0.07, 0.25, 0.5, frame, x, SEAT_Y - 0.06, z));
  return g;
}

function loaf(x: number, y: number, z: number, r = 0.08) {
  const b = new THREE.Mesh(new THREE.SphereGeometry(r, 7, 5), mat('#b07a3c'));
  b.scale.set(1.3, 0.7, 1);
  b.position.set(x, y, z);
  b.castShadow = true;
  return b;
}

/** Small round table with a wicker basket of bread and a jug. */
function bread() {
  const g = new THREE.Group();
  const top = cyl(0.36, 0.36, 0.05, mat(PAL.wood), 12);
  top.position.y = 0.55;
  g.add(top);
  const post = cyl(0.05, 0.08, 0.53, mat(PAL.woodDark), 6);
  post.position.y = 0.265;
  g.add(post);
  const basket = cyl(0.2, 0.15, 0.1, mat('#8a6a3a'), 10);
  basket.position.set(-0.06, 0.63, 0);
  g.add(basket);
  g.add(loaf(-0.1, 0.7, -0.03), loaf(0.0, 0.71, 0.05), loaf(-0.12, 0.72, 0.08, 0.06));
  const jug = cyl(0.05, 0.07, 0.18, mat('#8f4f26', 0.6), 8);
  jug.position.set(0.2, 0.67, 0.08);
  g.add(jug);
  return g;
}

function mug(x: number, z: number, y: number) {
  const c = cyl(0.04, 0.04, 0.09, mat('#6b4a2b', 0.7), 7);
  c.position.set(x, y + 0.045, z);
  return c;
}

/** Long table: bread, cheese, a roast, mugs and a pitcher. */
function feast() {
  const g = new THREE.Group();
  const y = 0.62;
  g.add(box(1.7, 0.06, 0.62, mat(PAL.woodLight), 0, y - 0.06));
  legs(g, 1.7, 0.62, y - 0.06, mat(PAL.woodDark));
  for (const x of [-0.55, 0.0, 0.55]) {
    const plate = cyl(0.12, 0.12, 0.02, IRON_LIGHT(), 10);
    plate.position.set(x, y + 0.01, 0.12);
    g.add(plate);
  }
  g.add(loaf(-0.55, y + 0.05, 0.12), loaf(0.55, y + 0.05, 0.12, 0.07));
  g.add(box(0.14, 0.08, 0.1, mat('#d9b44a'), 0.0, y + 0.02, 0.12)); // cheese
  const roast = new THREE.Mesh(new THREE.SphereGeometry(0.1, 7, 5), mat('#7a3a1e'));
  roast.scale.set(1.4, 0.8, 1);
  roast.position.set(-0.2, y + 0.06, -0.14);
  g.add(roast);
  g.add(mug(0.3, -0.15, y), mug(0.42, -0.1, y), mug(-0.75, -0.12, y));
  const pitcher = cyl(0.06, 0.08, 0.22, mat('#8f4f26', 0.6), 8);
  pitcher.position.set(0.7, y + 0.11, -0.12);
  g.add(pitcher);
  return g;
}

export function restModel(kind: RestKind): THREE.Group {
  switch (kind) {
    case 'bench':
      return bench();
    case 'stool':
      return stool();
    case 'backbench':
      return backbench();
    case 'armchair':
      return armchair();
    case 'bread':
      return bread();
    case 'feast':
      return feast();
  }
}

/** Shop tiles greyed as «скоро»: a soft pouf, a sofa, a banquet table. */
export type SoonRest = 'pouf' | 'sofa' | 'banquet';

export function soonModel(kind: SoonRest): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'pouf') {
    const p = cyl(0.26, 0.24, 0.3, RED(), 12);
    p.position.y = 0.2;
    g.add(p);
    for (const a of [0.4, 2.5, 4.6]) {
      const leg = cyl(0.03, 0.03, 0.06, mat(PAL.woodDark), 5);
      leg.position.set(Math.cos(a) * 0.16, 0.03, Math.sin(a) * 0.16);
      g.add(leg);
    }
  } else if (kind === 'sofa') {
    g.add(box(1.6, 0.18, 0.5, RED(), 0, 0.18), box(1.6, 0.4, 0.14, RED(), 0, 0.3, -0.2));
    for (const x of [-0.8, 0.8]) g.add(box(0.14, 0.28, 0.5, mat(PAL.woodDark), x, 0.18));
    legs(g, 1.6, 0.5, 0.18, mat(PAL.woodDark), 0.06);
  } else {
    const f = feast();
    f.add(box(1.72, 0.02, 0.4, RED(), 0, 0.6, 0));
    return f;
  }
  return g;
}
