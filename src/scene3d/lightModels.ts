// Light fixtures («Освещение») in 3D: a candle on a block, a torch in a stand, a lantern on a post,
// an oil lamp and a floor candelabrum. Built for rot 0, centred on the tile. Each one has a real
// PointLight at its flame (stations3d.ts adds it, Scene3D.ts makes it flicker).

import * as THREE from 'three';
import type { LightKind } from '../game/data';
import { box, cyl, IRON_LIGHT, mat } from './models';
import { PAL } from './palette';

/** Where the flame is, its colour and how bright the lamp is at full flame (before flicker). */
export const LIGHT_LOOK: Record<LightKind, { y: number; color: string; power: number; flicker: number }> = {
  candle: { y: 0.78, color: '#ffc27a', power: 2.4, flicker: 0.08 },
  torch: { y: 1.55, color: '#ff9a48', power: 5, flicker: 0.2 },
  lantern: { y: 1.4, color: '#ffbe6e', power: 4.2, flicker: 0.05 },
  lamp: { y: 1.42, color: '#ffb35c', power: 5.5, flicker: 0.1 },
  candelabra: { y: 1.45, color: '#ffc884', power: 7, flicker: 0.07 },
};

const iron = () => mat(PAL.metalDark, 0.55, 0.7);
const wax = () => mat('#e8dcc0', 0.8);
const flameMat = () => mat('#ffb45a', 0.6, 0, '#ff7a1e');

/** A small teardrop of fire with its base at y. */
function flame(x: number, y: number, z: number, r = 0.03, h = 0.09) {
  const f = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), flameMat());
  f.position.set(x, y + h / 2, z);
  return f;
}

function candleStick(g: THREE.Group, x: number, y: number, z: number, h = 0.12) {
  const c = cyl(0.025, 0.028, h, wax(), 6);
  c.position.set(x, y + h / 2, z);
  g.add(c, flame(x, y + h, z));
}

/** Tallow candle in an iron dish on an oak block. */
function candle() {
  const g = new THREE.Group();
  const block = cyl(0.17, 0.19, 0.55, mat(PAL.woodDark), 9);
  block.position.y = 0.275;
  const top = cyl(0.165, 0.165, 0.02, mat(PAL.woodLight), 9);
  top.position.y = 0.56;
  const dish = cyl(0.08, 0.06, 0.03, iron(), 8);
  dish.position.y = 0.585;
  g.add(block, top, dish);
  candleStick(g, 0, 0.6, 0, 0.13);
  return g;
}

/** Three iron feet and a pole of height h. */
function stand(g: THREE.Group, h: number, r = 0.022) {
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const foot = box(0.22, 0.03, 0.04, iron(), Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1);
    foot.rotation.y = -a;
    g.add(foot);
  }
  const pole = cyl(r, r * 1.3, h, iron(), 6);
  pole.position.y = h / 2;
  g.add(pole);
}

/** Pitch torch in an iron cup on a stand. */
function torch() {
  const g = new THREE.Group();
  stand(g, 1.2);
  const cup = cyl(0.07, 0.04, 0.12, iron(), 6);
  cup.position.y = 1.26;
  const head = cyl(0.05, 0.035, 0.2, mat('#3a2616'), 6);
  head.position.y = 1.34;
  g.add(cup, head, flame(0, 1.42, 0, 0.09, 0.3), flame(0.03, 1.45, 0.02, 0.05, 0.22), flame(-0.03, 1.44, -0.02, 0.05, 0.18));
  return g;
}

/** Wooden post with an arm; an oil lantern hangs from its hook over the tile centre. */
function lantern() {
  const g = new THREE.Group();
  const wood = mat(PAL.wood);
  g.add(box(0.26, 0.06, 0.26, mat(PAL.woodDark), -0.28, 0, 0), box(0.1, 1.85, 0.1, wood, -0.28, 0, 0));
  g.add(box(0.42, 0.07, 0.07, wood, -0.08, 1.72, 0));
  const brace = box(0.05, 0.32, 0.05, mat(PAL.woodDark), -0.18, 1.48, 0);
  brace.rotation.z = -0.7;
  g.add(brace);
  g.add(box(0.015, 0.14, 0.015, iron(), 0.04, 1.58, 0));
  // the lantern: iron cap and floor, horn panes glowing, a wick inside
  g.add(box(0.2, 0.04, 0.2, iron(), 0.04, 1.54, 0), box(0.18, 0.03, 0.18, iron(), 0.04, 1.29, 0));
  g.add(box(0.15, 0.22, 0.15, mat('#e8b878', 0.7, 0, '#c47a30'), 0.04, 1.32, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.02, 0.22, 0.02, iron(), 0.04 + sx * 0.085, 1.32, sz * 0.085));
  return g;
}

/** Clay oil lamp in a copper bowl on a tall forged stand. */
function lamp() {
  const g = new THREE.Group();
  stand(g, 1.25);
  const bowl = cyl(0.14, 0.06, 0.08, mat(PAL.copper, 0.5, 0.6), 10);
  bowl.position.y = 1.29;
  const clay = new THREE.Mesh(new THREE.SphereGeometry(0.07, 7, 5), mat('#8a5a3a'));
  clay.scale.set(1.3, 0.6, 1);
  clay.position.set(0, 1.35, 0);
  g.add(bowl, clay, flame(0.08, 1.35, 0, 0.035, 0.12));
  return g;
}

/** Floor candelabrum: a pole with crossed arms, five candles. */
function candelabra() {
  const g = new THREE.Group();
  stand(g, 1.2, 0.025);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 4), IRON_LIGHT());
  knob.position.y = 0.7;
  g.add(knob);
  g.add(box(0.48, 0.025, 0.025, iron(), 0, 1.22, 0), box(0.025, 0.025, 0.48, iron(), 0, 1.22, 0));
  const spots: [number, number][] = [[0, 0], [0.22, 0], [-0.22, 0], [0, 0.22], [0, -0.22]];
  for (const [x, z] of spots) {
    const cup = cyl(0.04, 0.03, 0.03, IRON_LIGHT(), 7);
    cup.position.set(x, 1.26, z);
    g.add(cup);
    candleStick(g, x, 1.27, z, x === 0 && z === 0 ? 0.16 : 0.12);
  }
  return g;
}

export function lightModel(kind: LightKind): THREE.Group {
  switch (kind) {
    case 'candle':
      return candle();
    case 'torch':
      return torch();
    case 'lantern':
      return lantern();
    case 'lamp':
      return lamp();
    case 'candelabra':
      return candelabra();
  }
}
