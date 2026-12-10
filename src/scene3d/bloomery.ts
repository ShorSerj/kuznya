// Bloomery («Сыродутный горн»), 2x2 tiles: a low, wide shaft of clay on a stone plinth, shorter than the
// smelter, with two tuyere pipes and hand bellows at the side, a glowing slag hole low at the front and
// a grey spongy bloom on a slab. Returns the hole (`coals`) so the scene can animate its glow.

import * as THREE from 'three';
import { PAL } from './palette';
import { box, cyl, IRON_LIGHT, mat } from './models';

export function bloomeryModel(bellows: boolean) {
  const g = new THREE.Group();
  const clay = mat('#7d4f36');
  const clayDark = mat('#5e3b2b');
  g.add(box(1.6, 0.16, 1.4, mat(PAL.stoneDark), 0, 0, -0.1));
  // a squat shaft, wider at the foot, ringed with clay bands
  const shaft = cyl(0.34, 0.6, 1.25, clay, 10);
  shaft.position.set(0, 0.16 + 0.62, -0.2);
  g.add(shaft);
  for (const [y, r] of [[0.5, 0.56], [1.0, 0.43]] as const) {
    const band = cyl(r, r, 0.06, clayDark, 10);
    band.position.set(0, y, -0.2);
    g.add(band);
  }
  // charging mouth, black with soot
  const rim = cyl(0.38, 0.38, 0.08, clayDark, 10);
  rim.position.set(0, 1.44, -0.2);
  const throat = cyl(0.24, 0.24, 0.02, mat(PAL.soot), 10);
  throat.position.set(0, 1.49, -0.2);
  g.add(rim, throat);
  // the slag hole, low at the front
  const coals = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.08), mat('#ff7030', 0.8, 0, '#ff5010'));
  coals.position.set(0, 0.3, 0.36);
  g.add(coals, box(0.46, 0.07, 0.12, clayDark, 0, 0.41, 0.36));
  // two tuyere pipes into the side of the shaft
  for (const z of [-0.45, 0.05]) {
    const pipe = cyl(0.045, 0.045, 0.5, clayDark, 6);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(-0.62, 0.42, z);
    g.add(pipe);
  }
  if (bellows) {
    // one big leather bellows at each tuyere
    for (const z of [-0.45, 0.05]) {
      const b = new THREE.Group();
      b.add(box(0.3, 0.05, 0.4, mat(PAL.wood)), box(0.28, 0.12, 0.38, mat(PAL.leatherDark), 0, 0.05), box(0.3, 0.04, 0.4, mat(PAL.wood), 0, 0.17));
      b.position.set(-0.98, 0.1, z);
      g.add(b);
    }
  }
  // the bloom: a rough grey lump on a stone slab, beside a heap of ore and charcoal
  g.add(box(0.5, 0.06, 0.34, mat(PAL.stone), 0.5, 0, 0.52));
  const bloom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15, 0), mat('#6a6b6d', 0.95));
  bloom.scale.set(1.3, 0.8, 1);
  bloom.position.set(0.5, 0.18, 0.52);
  g.add(bloom);
  for (const [x, z, c] of [[0.66, -0.2, '#4a3b34'], [0.5, -0.32, PAL.soot], [0.74, -0.38, PAL.soot], [0.56, -0.12, '#4a3b34']] as const) {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.1, 0), mat(c, 0.95));
    r.position.set(x, 0.12, z);
    g.add(r);
  }
  g.add(box(0.04, 0.5, 0.04, IRON_LIGHT(), 0.1, 0, 0.7)); // tongs leaning on the plinth
  return { group: g, coals };
}
