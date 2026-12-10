// The blocky smith figure (the floor and walls are in walls3d.ts).

import * as THREE from 'three';
import { PAL } from './palette';
import { box, IRON_LIGHT, mat } from './models';


/** Sacking of a helper's bag and cap. */
const SACK = '#a08660';
const SACK_DARK = '#6e5a3c';

// ---------- smith ----------

export interface SmithRig {
  root: THREE.Group;
  body: THREE.Group;
  legL: THREE.Object3D;
  legR: THREE.Object3D;
  armL: THREE.Object3D;
  armR: THREE.Object3D;
  hammer: THREE.Object3D;
  load: THREE.Group;
  ring: THREE.Mesh;
}

/**
 * A blocky smith about 1.1 tiles tall; limbs pivot at hips and shoulders for walking and hammering.
 * A helper (helper = true) is a younger lad: no apron and no beard, a felt cap, a sack on his back.
 */
export function smithModel(shirt: string, helper = false): SmithRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const skin = mat(PAL.skin);
  const limb = (m: THREE.Material, w: number, l: number, x: number, y: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    pivot.add(box(w, l, w, m, 0, -l));
    body.add(pivot);
    return pivot;
  };
  const legL = limb(mat(PAL.pants), 0.13, 0.42, -0.09, 0.45);
  const legR = limb(mat(PAL.pants), 0.13, 0.42, 0.09, 0.45);
  for (const l of [legL, legR]) l.add(box(0.15, 0.08, 0.2, mat(PAL.boots), 0, -0.45, 0.03));
  body.add(box(0.36, 0.4, 0.22, mat(shirt), 0, 0.45));
  body.add(box(0.2, 0.2, 0.2, skin, 0, 0.87));
  if (helper) {
    // a rope belt, a felt cap, and the sack he carries things in
    body.add(box(0.37, 0.04, 0.23, mat(PAL.woodDark), 0, 0.27));
    body.add(box(0.23, 0.06, 0.23, mat(SACK_DARK), 0, 1.0));
    body.add(box(0.17, 0.06, 0.17, mat(SACK_DARK), 0, 1.06));
    body.add(box(0.24, 0.05, 0.08, mat(SACK_DARK), 0, 0.99, 0.12));
    body.add(box(0.26, 0.3, 0.14, mat(SACK), 0, 0.5, -0.18));
    body.add(box(0.12, 0.06, 0.1, mat(SACK_DARK), 0, 0.68, -0.18));
    body.add(box(0.03, 0.42, 0.03, mat(SACK_DARK), -0.12, 0.5, 0.115));
  } else {
    body.add(box(0.3, 0.5, 0.03, mat(PAL.leather), 0, 0.3, 0.12));
    body.add(box(0.22, 0.07, 0.22, mat(PAL.hair), 0, 1.06));
    body.add(box(0.16, 0.1, 0.06, mat(PAL.hair), 0, 0.86, 0.1));
  }
  // eyes and a nose (every smith is the same bearded man for now): barely seen from the scene camera, they give the worker portraits a face
  for (const x of [-0.05, 0.05]) body.add(box(0.035, 0.03, 0.02, mat(PAL.outline), x, 1.0, 0.1));
  body.add(box(0.04, 0.045, 0.04, mat(PAL.skinDark), 0, 0.955, 0.11));
  const armL = limb(mat(shirt), 0.1, 0.36, -0.24, 0.82);
  const armR = limb(mat(shirt), 0.1, 0.36, 0.24, 0.82);
  armL.add(box(0.09, 0.08, 0.09, skin, 0, -0.42));
  armR.add(box(0.09, 0.08, 0.09, skin, 0, -0.42));
  const hammer = new THREE.Group();
  hammer.add(box(0.035, 0.32, 0.035, mat(PAL.wood), 0, -0.05));
  hammer.add(box(0.16, 0.08, 0.08, IRON_LIGHT(), 0, 0.25));
  hammer.position.set(0, -0.4, 0.04);
  hammer.rotation.x = Math.PI / 2;
  armR.add(hammer);
  const load = new THREE.Group();
  load.position.set(0, 0.55, 0.24);
  body.add(load);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.42, 24), new THREE.MeshBasicMaterial({ color: '#ff8a3d', transparent: true, opacity: 0.9 }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  root.add(ring);
  return { root, body, legL, legR, armL, armR, hammer, load, ring };
}
