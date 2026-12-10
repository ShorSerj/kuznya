// The building in 3D: the plot's ground (stone flags inside the hall, street cobbles outside) and the wall
// segments of state/walls.ts: timber-framed walls on a stone plinth, a door left ajar, a glazed window.
// Every wall stands full height (Ser: the camera turns, so nothing is cut away).

import * as THREE from 'three';
import { BLOCK, GRID_W, PLOT_H, PLOT_W, type WallKind } from '../game/data';
import { behindShowcase, edgeBetween, edgeKey, enclosedBlocks, hallOf, parseEdge, type Edge, type GameState } from '../game/state';
import { PAL, seeded } from './palette';
import { box, mat } from './models';
import { disposeTree } from './stations3d';
import { floorPatch } from './floorModels';

const H = 2.4;
const T = 0.3;
const STONE = '#5d5348';
const PLASTER = '#7a6a56';
const GLASS = () => mat('#6f8494', 1, 0, '#4a5a66');

/**
 * One wall segment BLOCK tiles long along local x (from -BLOCK/2), its face at z = 0.
 * `skip`: tiles of a plain wall left open (the pickup window has its own piece of wall).
 * `ends`: corner posts at both ends; in the scene they belong to the corners (nodePost), shared by the walls meeting
 * there, since two posts in one place flicker.
 */
export function wallPiece(kind: WallKind, skip: number[] = [], ends = true) {
  const g = new THREE.Group();
  const top = H;
  const stone = mat(STONE);
  const plaster = mat(PLASTER);
  const frame = mat(PAL.woodDark);
  const L = BLOCK;
  const x0 = -L / 2;
  /** Plinth and plaster between local x a..b, up to height `to`, from height `from`. */
  const span = (a: number, b: number, from = 0, to = top) => {
    if (b - a < 1e-3 || to - from < 1e-3) return;
    const c = (a + b) / 2;
    const plinth = Math.min(0.5, to);
    if (from < plinth) g.add(box(b - a, plinth - from, T + 0.04, stone, c, from, 0));
    if (to > Math.max(from, plinth)) g.add(box(b - a, to - Math.max(from, plinth), T, plaster, c, Math.max(from, plinth), 0));
  };
  if (kind === 'wall') {
    for (let k = 0; k < L; k++) if (!skip.includes(k)) span(x0 + k, x0 + k + 1);
  } else if (kind === 'door') {
    const w = 1.1;
    const dh = 2.0;
    span(x0, -w / 2);
    span(w / 2, -x0);
    span(-w / 2, w / 2, dh, top);
    // door posts and a threshold; the leaf stands ajar into the hall
    for (const sx of [-1, 1]) g.add(box(0.12, dh, T + 0.06, frame, (sx * w) / 2, 0, 0));
    g.add(box(w, 0.04, T + 0.1, mat(PAL.woodDark), 0, 0, 0));
    {
      g.add(box(w + 0.24, 0.14, T + 0.08, frame, 0, dh, 0));
      const leaf = new THREE.Group();
      leaf.position.set(-w / 2 + 0.06, 0, 0.1);
      leaf.rotation.y = -1.1;
      leaf.add(box(w - 0.12, dh - 0.06, 0.07, mat(PAL.wood), (w - 0.12) / 2, 0.02, 0));
      for (const y of [0.4, 1.5]) leaf.add(box(w - 0.12, 0.08, 0.09, mat(PAL.metalMid, 0.5, 0.6), (w - 0.12) / 2, y, 0));
      g.add(leaf);
    }
  } else {
    const w = 1.3;
    const [sill, head] = [0.9, 1.9];
    span(x0, -w / 2);
    span(w / 2, -x0);
    span(-w / 2, w / 2, 0, sill);
    {
      span(-w / 2, w / 2, head, top);
      g.add(box(w, (head - sill), 0.03, GLASS(), 0, sill, 0));
      g.add(box(0.06, head - sill, 0.08, frame, 0, sill, 0), box(w, 0.06, 0.08, frame, 0, (sill + head) / 2, 0));
      g.add(box(w + 0.1, 0.08, T + 0.16, frame, 0, sill, 0), box(w + 0.1, 0.1, T + 0.04, frame, 0, head, 0));
    }
  }
  // the timber frame: corner posts and a post in the middle, a beam along the top between the corners
  if (ends)
    for (const x of [x0, -x0]) {
      const post = nodePost();
      post.position.x = x;
      g.add(post);
    }
  // the beam's top stands a little above the plaster: two faces in one plane flicker
  if (kind === 'wall') g.add(box(0.22, top + 0.02, T + 0.08, frame, 0, 0, 0));
  if (skip.length === 0) g.add(box(L - POST, 0.16, T + 0.06, frame, 0, top - 0.12, 0));
  return g;
}

const POST = 0.38;

/** A square corner post, where wall segments meet. */
export function nodePost() {
  return box(POST, H + 0.1, POST, mat(PAL.woodDark), 0, 0, 0);
}

/** Where a segment stands: its centre on the floor and its turn (local x runs along the edge, +x to +z on a side wall). */
export function edgePlace(e: Edge) {
  return e.dir === 'h'
    ? { x: e.i * BLOCK + BLOCK / 2, z: 1 + e.j * BLOCK, rot: 0 }
    : { x: e.i * BLOCK, z: 1 + e.j * BLOCK + BLOCK / 2, rot: -Math.PI / 2 };
}

/** Tiles of a segment the pickup window takes. */
function showcaseSkips(s: GameState, e: Edge) {
  const out: number[] = [];
  for (const st of s.stations) {
    if (st.kind !== 'showcase') continue;
    for (const { from, to } of behindShowcase(st)) {
      const be = edgeBetween(from[0], from[1], to[0], to[1]);
      if (!be || edgeKey(be) !== edgeKey(e)) continue;
      out.push(e.dir === 'h' ? from[0] - e.i * BLOCK : from[1] - 1 - e.j * BLOCK);
    }
  }
  return out;
}

/** Ground and walls, rebuilt whenever the walls or the pickup window change. */
export class Building3D {
  readonly group = new THREE.Group();
  readonly walls = new THREE.Group();
  private floors = new THREE.Group();
  private floorSig = '';

  /** «Пол» coverings, one patch per covered block. */
  private syncFloors(s: GameState) {
    const sig = JSON.stringify(s.floors ?? {});
    if (sig === this.floorSig) return;
    this.floorSig = sig;
    // the patches share one geometry and material: dropped, not disposed
    this.floors.clear();
    for (const [k, kind] of Object.entries(s.floors ?? {})) {
      const [i, j] = k.split(',').map(Number);
      const patch = floorPatch(kind);
      patch.position.set(i * BLOCK, 0, 1 + j * BLOCK);
      this.floors.add(patch);
    }
  }
  private ground: THREE.InstancedMesh;
  private sig = '';
  private shade: number[] = [];

  constructor() {
    const n = PLOT_W * BLOCK * PLOT_H * BLOCK;
    this.ground = new THREE.InstancedMesh(new THREE.BoxGeometry(0.96, 0.1, 0.96), new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), n);
    this.ground.receiveShadow = true;
    const rnd = seeded(3);
    for (let i = 0; i < n; i++) this.shade.push(rnd());
    const W = GRID_W;
    const D = PLOT_H * BLOCK;
    // the street around the plot
    const base = box(W + 6, 0.2, D + 6, mat('#1c1713'), W / 2, -0.32, 1 + D / 2);
    base.receiveShadow = true;
    this.group.add(this.ground, base, this.walls, this.floors);
  }

  sync(s: GameState) {
    this.syncFloors(s);
    const win = s.stations.filter((x) => x.kind === 'showcase').map((x) => `${x.x},${x.y},${x.rot ?? 0}`);
    const sig = JSON.stringify(s.walls) + win.join(';');
    if (sig === this.sig) return;
    this.sig = sig;
    // flags where the walls close in, cobbles elsewhere: only the look, the whole plot is usable
    const hall = enclosedBlocks(s.walls);
    const c = new THREE.Color();
    const m = new THREE.Matrix4();
    let n = 0;
    for (let y = 1; y <= PLOT_H * BLOCK; y++)
      for (let x = 0; x < PLOT_W * BLOCK; x++) {
        const inHall = hall.has(`${Math.floor(x / BLOCK)},${Math.floor((y - 1) / BLOCK)}`);
        const r = this.shade[n];
        m.makeTranslation(x + 0.5, (inHall ? -0.05 : -0.1) - r * 0.02, y + 0.5);
        this.ground.setMatrixAt(n, m);
        // flags of the hall, darker worn cobbles of the yard
        c.set(inHall ? '#4a3d32' : '#4a4540').lerp(new THREE.Color(inHall ? '#6e5c4a' : '#615a51'), r);
        this.ground.setColorAt(n++, c);
      }
    this.ground.instanceMatrix.needsUpdate = true;
    if (this.ground.instanceColor) this.ground.instanceColor.needsUpdate = true;
    disposeTree(this.walls);
    this.walls.clear();
    // corner posts: one per node, shared by the walls meeting there
    const nodes = new Set<string>();
    const nodeOf = (x: number, z: number) => {
      const nk = `${x},${z}`;
      if (nodes.has(nk)) return;
      nodes.add(nk);
      const post = nodePost();
      post.position.set(x, 0, z);
      this.walls.add(post);
    };
    for (const k of Object.keys(s.walls)) {
      const e = parseEdge(k);
      const x = e.i * BLOCK;
      const z = 1 + e.j * BLOCK;
      nodeOf(x, z);
      if (e.dir === 'h') nodeOf(x + BLOCK, z);
      else nodeOf(x, z + BLOCK);
    }
    for (const [k, kind] of Object.entries(s.walls)) {
      const e = parseEdge(k);
      const p = edgePlace(e);
      const piece = wallPiece(kind, kind === 'wall' ? showcaseSkips(s, e) : [], false);
      piece.position.set(p.x, 0, p.z);
      piece.userData.edge = k;
      piece.rotation.y = p.rot;
      this.walls.add(piece);
    }
    // walls cast shadows on the floor but take none: the sun grazes their faces, which draws stair-step shadow edges
    this.walls.traverse((c) => (c.receiveShadow = false));
  }

  /** The plot's box on the floor (tiles), for the sun's shadow camera. */
  hallBox() {
    const b = [...hallOf()].map((k) => k.split(',').map(Number));
    if (!b.length) return { x0: 0, x1: BLOCK, z0: 1, z1: 1 + BLOCK };
    return {
      x0: Math.min(...b.map((q) => q[0])) * BLOCK,
      x1: (Math.max(...b.map((q) => q[0])) + 1) * BLOCK,
      z0: 1 + Math.min(...b.map((q) => q[1])) * BLOCK,
      z1: 1 + (Math.max(...b.map((q) => q[1])) + 1) * BLOCK,
    };
  }
}
