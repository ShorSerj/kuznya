// «Пол» coverings in 3D: one block (4x4 tiles) of boards, cobbles, slabs or tiles as a single instanced mesh,
// laid just over the ground. Also the pictures of the «Пол» tiles, the «скоро» ones included.

import * as THREE from 'three';
import { BLOCK, type FloorKind, type SoonFloor } from '../game/data';
import { seeded } from './palette';

/** A piece: centre x/z in the block (0..BLOCK), size w/d, top height, colour. */
type Piece = [x: number, z: number, w: number, d: number, h: number, color: string];

const TOP = 0.012;

function mix(a: string, b: string, t: number) {
  return '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
}

function pieces(kind: FloorKind | SoonFloor): Piece[] {
  const rnd = seeded(kind.length * 7 + kind.charCodeAt(0));
  const out: Piece[] = [];
  const L = BLOCK;
  switch (kind) {
    case 'planks':
    case 'dark_planks': {
      // boards along x, half a tile wide, joints staggered row by row
      const [a, b] = kind === 'planks' ? ['#7a5a3a', '#94704a'] : ['#3e2a1c', '#57402c'];
      for (let r = 0; r < L * 2; r++) {
        const z = (r + 0.5) / 2;
        const cuts = r % 2 ? [0, 1.5, 3, L] : [0, 2.5, L];
        for (let c = 0; c + 1 < cuts.length; c++) {
          const len = cuts[c + 1] - cuts[c];
          out.push([cuts[c] + len / 2, z, len - 0.03, 0.47, TOP, mix(a, b, rnd())]);
        }
      }
      break;
    }
    case 'cobble':
      for (let x = 0; x < L * 3; x++)
        for (let z = 0; z < L * 3; z++) {
          const s = 0.27 + rnd() * 0.04;
          out.push([(x + 0.5) / 3 + (rnd() - 0.5) * 0.03, (z + 0.5) / 3 + (rnd() - 0.5) * 0.03, s, s, TOP + rnd() * 0.01, mix('#55504a', '#7a736a', rnd())]);
        }
      break;
    case 'flags':
      // slabs a tile and a half or one tile, in rows with staggered joints
      for (let r = 0; r < L; r++) {
        const cuts = r % 2 ? [0, 1.5, 2.5, L] : [0, 1, 2.5, L];
        for (let c = 0; c + 1 < cuts.length; c++) {
          const len = cuts[c + 1] - cuts[c];
          out.push([cuts[c] + len / 2, r + 0.5, len - 0.05, 0.95, TOP, mix('#6d6152', '#8a7c68', rnd())]);
        }
      }
      break;
    case 'tiles':
      for (let x = 0; x < L * 2; x++)
        for (let z = 0; z < L * 2; z++) out.push([(x + 0.5) / 2, (z + 0.5) / 2, 0.46, 0.46, TOP, mix('#b5aa98', '#c9bfae', rnd())]);
      break;
    case 'checker':
      for (let x = 0; x < L * 2; x++)
        for (let z = 0; z < L * 2; z++) out.push([(x + 0.5) / 2, (z + 0.5) / 2, 0.48, 0.48, TOP, (x + z) % 2 ? '#2c2a26' : '#8a8a78']);
      break;
    case 'slate':
      for (let x = 0; x < L * 2; x++)
        for (let z = 0; z < L; z++) out.push([(x + 0.5) / 2, z + 0.5, 0.47, 0.96, TOP, mix('#2e3436', '#454c4f', rnd())]);
      break;
    case 'basalt':
      for (let x = 0; x < L; x++) for (let z = 0; z < L; z++) out.push([x + 0.5, z + 0.5, 0.96, 0.96, TOP, mix('#1f1d1c', '#2e2b29', rnd())]);
      break;
    case 'brick':
      for (let r = 0; r < L * 4; r++) {
        const off = r % 2 ? 0.25 : 0;
        for (let c = 0; c < L * 2; c++) {
          const x0 = c / 2 + off;
          const x1 = Math.min(L, x0 + 0.5);
          if (x1 - x0 > 0.05) out.push([(x0 + x1) / 2, (r + 0.5) / 4, x1 - x0 - 0.03, 0.22, TOP, mix('#7a3a28', '#93503a', rnd())]);
        }
        if (off) out.push([0.125, (r + 0.5) / 4, 0.22, 0.22, TOP, '#84442f']);
      }
      break;
  }
  return out;
}

const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, -0.5, 0);
const material = new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true });

/** One block of a covering, from (0, 0) to (BLOCK, BLOCK) on the floor. */
export function floorPatch(kind: FloorKind | SoonFloor) {
  const list = pieces(kind);
  const mesh = new THREE.InstancedMesh(geo, material, list.length);
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  list.forEach(([x, z, w, d, h, color], i) => {
    // pieces are 0.04 thick, their tops at h
    m.makeScale(w, 0.04, d).setPosition(x, h, z);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.set(color));
  });
  mesh.receiveShadow = true;
  return mesh;
}
