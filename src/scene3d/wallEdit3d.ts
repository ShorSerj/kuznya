// Building walls in the scene: which block edge the pointer is on, the bold lines of the 4x4 blocks,
// and the ghost of the wall piece about to go up (green where it can, red where not; a red X to take one down).

import * as THREE from 'three';
import { BLOCK, PLOT_H, PLOT_W, type FloorKind, type WallKind } from '../game/data';
import { blockKey, edgeKey, floorBlocker, onPlot, removeWallBlocker, wallBlocker, type Edge, type GameState } from '../game/state';
import { disposeTree } from './stations3d';
import { edgePlace, wallPiece } from './walls3d';

/** The block edge nearest to a floor point (x, z in tiles). */
export function edgeAt(x: number, z: number): Edge {
  const vi = Math.round(x / BLOCK);
  const hj = Math.round((z - 1) / BLOCK);
  const dv = Math.abs(x - vi * BLOCK);
  const dh = Math.abs(z - 1 - hj * BLOCK);
  return dv < dh ? { dir: 'v', i: vi, j: Math.floor((z - 1) / BLOCK) } : { dir: 'h', i: Math.floor(x / BLOCK), j: hj };
}

/** Bold white lines along every block edge of the plot (flat strips: WebGL lines are one pixel wide). */
export function blockLines() {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false });
  const W = PLOT_W * BLOCK;
  const D = PLOT_H * BLOCK;
  const strip = (w: number, d: number, x: number, z: number) => {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m);
    s.position.set(x, 0, z);
    g.add(s);
  };
  for (let i = 0; i <= PLOT_W; i++) strip(0.08, D, i * BLOCK, 1 + D / 2);
  for (let j = 0; j <= PLOT_H; j++) strip(W, 0.08, W / 2, 1 + j * BLOCK);
  return g;
}

/** The wall piece under the pointer, drawn see-through in green or red. */
export class WallGhost {
  readonly group = new THREE.Group();
  private model = new THREE.Group();
  private key = '';
  private ok = new THREE.MeshStandardMaterial({ color: '#8fd06a', transparent: true, opacity: 0.55, depthWrite: false });
  private bad = new THREE.MeshStandardMaterial({ color: '#ff6a5a', transparent: true, opacity: 0.55, depthWrite: false });
  private grey = new THREE.MeshStandardMaterial({ color: '#9a948c', transparent: true, opacity: 0.45, depthWrite: false });
  private cross = new THREE.Group();

  constructor() {
    // a red X standing over a wall to take down
    const m = new THREE.MeshBasicMaterial({ color: '#e0322a', depthTest: false, transparent: true });
    for (const a of [Math.PI / 4, -Math.PI / 4]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.32, 0.05), m);
      bar.rotation.z = a;
      bar.renderOrder = 10;
      this.cross.add(bar);
    }
    this.cross.position.y = 1.3;
    this.model.add(this.cross);
    this.group.add(this.model);
    this.group.visible = false;
  }

  draw(s: GameState, kind: WallKind | 'remove' | null, e: Edge | null) {
    if (!kind || !e || !onPlot(e)) {
      this.group.visible = false;
      return;
    }
    const piece: WallKind = kind === 'remove' ? (s.walls[edgeKey(e)] ?? 'wall') : kind;
    const good = kind === 'remove' ? removeWallBlocker(s, e) === null : wallBlocker(s, e, kind) === null;
    const k = `${piece}:${good}:${kind === 'remove'}`;
    if (k !== this.key) {
      this.key = k;
      for (const c of [...this.model.children]) {
        if (c === this.cross) continue;
        disposeTree(c);
        this.model.remove(c);
      }
      const g = wallPiece(piece);
      // taking down: red with an X where it can come down, grey where it cannot
      const mat = kind === 'remove' ? (good ? this.bad : this.grey) : good ? this.ok : this.bad;
      g.traverse((c) => {
        const mesh = c as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.material = mat;
          mesh.castShadow = false;
        }
      });
      // a little proud of the wall, so it shows over the one standing there
      g.scale.set(1.01, 1.02, 1.3);
      this.model.add(g);
      this.cross.visible = kind === 'remove' && good;
    }
    // nothing to take down here
    this.model.visible = kind !== 'remove' || !!s.walls[edgeKey(e)];
    const p = edgePlace(e);
    this.group.position.set(p.x, 0.01, p.z);
    this.group.rotation.y = p.rot;
    this.group.visible = true;
  }
}

/** The block a covering goes on: green where it can, red where not; to take one up, red over a covered block. */
export class FloorGhost {
  readonly mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(BLOCK - 0.1, BLOCK - 0.1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#6cc04a', transparent: true, opacity: 0.4, depthWrite: false }),
  );

  constructor() {
    this.mesh.visible = false;
  }

  draw(s: GameState, kind: FloorKind | 'remove' | null, b: { i: number; j: number } | null) {
    this.mesh.visible = !!kind && !!b;
    if (!kind || !b) return;
    const ok = kind === 'remove' ? !!s.floors[blockKey(b.i, b.j)] : floorBlocker(s, b.i, b.j, kind) === null;
    const color = kind === 'remove' ? (ok ? '#e0322a' : '#9a948c') : ok ? '#6cc04a' : '#d0632b';
    (this.mesh.material as THREE.MeshBasicMaterial).color.set(color);
    this.mesh.position.set(b.i * BLOCK + BLOCK / 2, 0.04, 1 + b.j * BLOCK + BLOCK / 2);
  }
}
