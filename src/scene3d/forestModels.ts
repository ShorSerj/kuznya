// Models of the forest: pines and stumps, and the pieces that stand on the clearing (cart, bedroll,
// chopping block, sawhorse, torch, campfire). Each piece is centred on its footprint with its front
// towards +z (turned by the scene for its rot); the piles are shown as many as the state says.

import * as THREE from 'three';
import type { ForestKind, ForestTree } from '../game/forestMap';
import { box, cyl, mat } from './models';
import { PAL, seeded } from './palette';

const GREENS = ['#2f5a34', '#376b3a', '#27502f', '#3f7440'];
/** How many logs the cart's pile can show. */
export const PILE = 36;

/** A pine: trunk and three stacked cones, origin at the foot. */
export function pine(t: ForestTree, shade: number) {
  const g = new THREE.Group();
  const k = t.size * 0.8;
  const trunk = cyl(0.11 * k, 0.17 * k, 1.5 * k, mat(PAL.woodDark), 6);
  trunk.position.y = 0.75 * k;
  g.add(trunk);
  const needle = mat(GREENS[shade % GREENS.length], 0.95);
  [
    { r: 1.05, h: 1.3, y: 1.1 },
    { r: 0.8, h: 1.2, y: 1.85 },
    { r: 0.52, h: 1.1, y: 2.5 },
  ].forEach((c) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(c.r * k, c.h * k, 7), needle);
    cone.position.y = (c.y + c.h / 2 - 0.2) * k;
    cone.castShadow = cone.receiveShadow = true;
    g.add(cone);
  });
  g.position.set(t.x, 0, t.y);
  g.rotation.y = t.id * 1.7;
  return g;
}

export function stump(t: ForestTree) {
  const g = new THREE.Group();
  const s = cyl(0.19 * t.size, 0.24 * t.size, 0.3, mat(PAL.woodDark), 7);
  s.position.y = 0.15;
  const top = cyl(0.16 * t.size, 0.16 * t.size, 0.02, mat(PAL.woodLight), 7);
  top.position.y = 0.31;
  g.add(s, top);
  g.position.set(t.x, 0, t.y);
  return g;
}

/** A wheel: a drum with a hub, axis along x. */
function wheel(r: number) {
  const g = new THREE.Group();
  const rim = cyl(r, r, 0.09, mat(PAL.wood), 12);
  rim.rotation.z = Math.PI / 2;
  const hub = cyl(r * 0.25, r * 0.25, 0.14, mat(PAL.woodDark), 6);
  hub.rotation.z = Math.PI / 2;
  g.add(rim, hub);
  return g;
}

export function cartModel() {
  const g = new THREE.Group();
  const wood = mat(PAL.wood);
  const dark = mat(PAL.woodDark);
  g.add(box(2.1, 0.1, 1.3, dark, 0, 0.5));
  // low sides and the tailboard
  g.add(box(2.1, 0.32, 0.08, wood, 0, 0.6, 0.61), box(2.1, 0.32, 0.08, wood, 0, 0.6, -0.61));
  g.add(box(0.08, 0.32, 1.3, wood, -1.01, 0.6), box(0.08, 0.32, 1.3, wood, 1.01, 0.6));
  for (const x of [-1.2, 1.2]) {
    const w = wheel(0.46);
    w.position.set(x, 0.46, 0);
    g.add(w);
  }
  const axle = cyl(0.05, 0.05, 2.5, dark, 6);
  axle.rotation.z = Math.PI / 2;
  axle.position.y = 0.46;
  g.add(axle);
  // shafts for the cart-horse
  for (const x of [-0.45, 0.45]) {
    const sh = box(0.07, 0.07, 1.7, wood, x, 0.55, -1.7);
    sh.rotation.x = -0.06;
    g.add(sh);
  }
  const pile: THREE.Mesh[] = [];
  const rnd = seeded(5);
  const log = mat(PAL.woodLight);
  const end = mat('#c79a63');
  for (let i = 0; i < PILE; i++) {
    const layer = Math.floor(i / 12);
    const k = i % 12;
    const m = cyl(0.1, 0.1, 0.72, rnd() < 0.3 ? end : log, 6);
    m.rotation.z = Math.PI / 2;
    m.position.set(-0.55 + (k % 6) * 0.22 + layer * 0.05, 0.68 + layer * 0.19 + (k >= 6 ? 0.09 : 0) - 0.03, -0.38 + Math.floor(k / 6) * 0.34 + (rnd() - 0.5) * 0.05);
    m.visible = false;
    pile.push(m);
    g.add(m);
  }
  return { group: g, pile };
}

export function bedrollModel() {
  const g = new THREE.Group();
  g.add(box(0.62, 0.08, 1.9, mat('#7c6a47'), 0, 0));
  g.add(box(0.56, 0.1, 1.2, mat('#7a3e2c'), 0, 0.07, 0.25));
  g.add(box(0.46, 0.1, 0.32, mat('#d6c9a8'), 0, 0.08, -0.7));
  return g;
}

export function axeModel() {
  const g = new THREE.Group();
  g.add(box(0.05, 0.62, 0.05, mat(PAL.wood), 0, -0.1));
  g.add(box(0.05, 0.22, 0.2, mat(PAL.metalMid, 0.45, 0.75), 0, 0.38, 0.08));
  return g;
}

export function blockModel() {
  const g = new THREE.Group();
  const b = cyl(0.36, 0.4, 0.55, mat(PAL.woodLight), 9);
  b.position.y = 0.275;
  g.add(b);
  const top = cyl(0.33, 0.33, 0.02, mat('#c79a63'), 9);
  top.position.y = 0.56;
  g.add(top);
  const axe = axeModel();
  axe.position.set(0.05, 0.9, 0);
  axe.rotation.set(0.15, 0.3, 0.5);
  g.add(axe);
  // split halves around it
  const rnd = seeded(11);
  for (let i = 0; i < 6; i++) {
    const h = box(0.12, 0.12, 0.42, mat(PAL.woodLight), 0, 0);
    const a = 0.7 + i * 0.9;
    h.position.set(Math.cos(a) * (0.75 + rnd() * 0.3), 0.06, Math.sin(a) * (0.75 + rnd() * 0.3));
    h.rotation.y = rnd() * 3;
    g.add(h);
  }
  // billets waiting to be split, shown as many as there are (forest.billets)
  const billets: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const b = cyl(0.13, 0.13, 0.36, mat(PAL.woodLight), 7);
    b.position.set(0.9 + (i % 4) * 0.28, 0.18 + Math.floor(i / 8) * 0.34, -0.2 + (Math.floor(i / 4) % 2) * 0.3);
    b.visible = false;
    billets.push(b);
    g.add(b);
  }
  return { group: g, billets };
}

export function sawhorseModel() {
  const g = new THREE.Group();
  const wood = mat(PAL.wood);
  for (const x of [-0.6, 0.6]) {
    for (const s of [-1, 1]) {
      const leg = box(0.08, 0.85, 0.08, wood, 0, 0);
      leg.position.set(x, 0.4, s * 0.12);
      leg.rotation.x = s * 0.35;
      g.add(leg);
    }
  }
  g.add(box(0.1, 0.1, 0.1, wood, -0.6, 0.78), box(0.1, 0.1, 0.1, wood, 0.6, 0.78));
  const beam = box(1.4, 0.08, 0.1, mat(PAL.woodDark), 0, 0.82);
  g.add(beam);
  // the log being sawn
  const log = cyl(0.17, 0.17, 1.7, mat(PAL.woodLight), 8);
  log.rotation.z = Math.PI / 2;
  log.position.set(0, 1.05, 0);
  g.add(log);
  // sawdust and an off-cut underneath
  const dust = box(0.9, 0.02, 0.3, mat('#d9c18f'), 0.1, 0, 0.1);
  g.add(dust);
  // felled logs waiting for the saw, shown as many as there are (forest.logs)
  const logs: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const l = cyl(0.15, 0.15, 1.7, mat(PAL.woodLight), 7);
    l.rotation.z = Math.PI / 2;
    l.position.set(0, 0.15 + Math.floor(i / 3) * 0.28, -1.1 - (i % 3) * 0.32);
    l.visible = false;
    logs.push(l);
    g.add(l);
  }
  return { group: g, logs };
}

/** A torch on a post, with a flame (the light itself is the scene's). */
export function torchModel() {
  const g = new THREE.Group();
  g.add(box(0.08, 1.5, 0.08, mat(PAL.woodDark), 0, 0));
  g.add(box(0.2, 0.1, 0.2, mat(PAL.soot), 0, 1.5));
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 6), mat('#ff9a3c', 0.6, 0, '#ff6a20'));
  flame.position.y = 1.82;
  g.add(flame);
  return { group: g, flame };
}

/** A campfire: a ring of stones, crossed logs and a flame. */
export function campfireModel() {
  const g = new THREE.Group();
  const stone = mat(PAL.stoneDark);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), stone);
    m.position.set(Math.cos(a) * 0.36, 0.07, Math.sin(a) * 0.36);
    m.castShadow = true;
    g.add(m);
  }
  for (const r of [0.5, 2.1]) {
    const l = cyl(0.06, 0.06, 0.6, mat(PAL.woodDark), 6);
    l.rotation.set(0, r, Math.PI / 2);
    l.position.y = 0.1;
    g.add(l);
  }
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 6), mat('#ff9a3c', 0.6, 0, '#ff6a20'));
  flame.position.y = 0.4;
  g.add(flame);
  return { group: g, flame };
}

/** A model for each kind of piece, centred on its footprint; the working pieces hand back their piles. */
export function forestPiece(kind: ForestKind) {
  switch (kind) {
    case 'cart':
      return cartModel();
    case 'bedroll':
      return { group: bedrollModel() };
    case 'block':
      return blockModel();
    case 'sawhorse':
      return sawhorseModel();
    case 'torch':
      return torchModel();
    case 'campfire':
      return campfireModel();
  }
}

