// Level-2 look for storages and chests (Ser: visibly different from level 1): the level-1 model
// plus riveted steel corners and brass trim, so the same picture of stock still shows through.

import * as THREE from 'three';
import { PAL } from './palette';
import { box, mat } from './models';

export type Store2Kind = 'pallet' | 'rack' | 'crate' | 'chest';

const brassMat = () => mat('#c9a24a', 0.35, 0.85);
const steelMat = () => mat('#6d7379', 0.4, 0.8);

/** Add the level-2 trim to a level-1 model of the given shape. Returns the same group. */
export function addLevel2(g: THREE.Group, kind: Store2Kind): THREE.Group {
  const steel = steelMat();
  const brass = brassMat();
  if (kind === 'pallet') {
    // side boards round the bed (the front stays low so the stack shows), steel corner brackets and brass studs
    const side = mat(PAL.woodDark);
    g.add(box(0.92, 0.3, 0.04, side, 0, 0.04, -0.42));
    for (const x of [-0.44, 0.44]) g.add(box(0.04, 0.3, 0.84, side, x, 0.04));
    g.add(box(0.92, 0.1, 0.04, side, 0, 0.04, 0.42));
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      g.add(box(0.1, 0.12, 0.1, steel, x * 0.42, 0, z * 0.4));
      g.add(box(0.04, 0.02, 0.04, brass, x * 0.42, 0.12, z * 0.4));
    }
    g.add(box(0.94, 0.03, 0.05, steel, 0, 0.34, -0.42));
    for (const x of [-0.44, 0.44]) g.add(box(0.05, 0.03, 0.86, steel, x, 0.34));
  } else if (kind === 'rack') {
    // a steel top bar over each end frame, brass balls on the uprights
    for (const x of [-0.42, 0.42]) {
      g.add(box(0.05, 0.04, 0.66, steel, x, 0.52));
      for (const z of [-0.3, 0.3]) g.add(box(0.07, 0.07, 0.07, brass, x, 0.55, z));
    }
    g.add(box(0.88, 0.03, 0.03, steel, 0, 0.3, -0.3), box(0.88, 0.03, 0.03, steel, 0, 0.3, 0.3));
  } else if (kind === 'crate') {
    // steel-clad corners, a second iron band and brass caps on the posts
    const S = 2.8;
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const h = z > 0 ? 0.7 : 0.96;
      g.add(box(0.22, h, 0.22, steel, (x * (S - 0.22)) / 2, 0, (z * (S - 0.22)) / 2));
      g.add(box(0.14, 0.06, 0.14, brass, (x * (S - 0.22)) / 2, h, (z * (S - 0.22)) / 2));
    }
    g.add(box(S + 0.02, 0.06, 0.1, steel, 0, 0.62, -S / 2 + 0.04));
    g.add(box(0.1, 0.06, S + 0.02, steel, -S / 2 + 0.04, 0.62), box(0.1, 0.06, S + 0.02, steel, S / 2 - 0.04, 0.62));
  } else {
    // steel corner plates, brass studs along the lid and a bigger brass lock
    for (const x of [-0.39, 0.39]) {
      g.add(box(0.06, 0.38, 0.54, steel, x, 0));
      for (const z of [-0.18, 0, 0.18]) g.add(box(0.03, 0.03, 0.03, brass, x + (x < 0 ? -0.03 : 0.03), 0.3, z));
    }
    g.add(box(0.2, 0.18, 0.03, brass, 0, 0.18, 0.27));
    g.add(box(0.05, 0.07, 0.04, mat(PAL.metalDark, 0.5, 0.6), 0, 0.2, 0.285));
  }
  return g;
}
