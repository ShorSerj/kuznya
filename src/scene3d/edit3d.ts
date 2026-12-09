// Pointer in the 3D scene: clicking smiths, and building or moving equipment
// on floor tiles (picked by a ray onto the floor), with a ghost of what is placed.

import * as THREE from 'three';
import { GRID_H, GRID_W, type ItemId, type StationKind } from '../game/data';
import { build, canPlace, footprint, moveStation, stationAt, stationBusy, type GameState, type Rot } from '../game/state';
import { act, getMode, getState, openChest, select, setMode } from '../game/store';
import { disposeTree, place, stationModel } from './stations3d';

/** Top-left tile for a station held centred under the cursor tile (same as in 2D). */
function anchorTile(kind: StationKind, hx: number, hy: number, rot: Rot = 0) {
  const f = footprint(kind, rot);
  return { x: hx - Math.floor((f.w - 1) / 2), y: hy - Math.floor((f.h - 1) / 2) };
}


/** Wire the pointer to the canvas; returns the per-frame ghost update. */
export function attachEditing(el: HTMLCanvasElement, camera: THREE.Camera, scene: THREE.Scene, actors: THREE.Group) {
// ---- pointer: click smiths, build and move equipment on the floor tiles ----
const ray = new THREE.Raycaster();
const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const ndc = new THREE.Vector2();
let hover: { x: number; y: number } | null = null;
const aim = (e: PointerEvent) => {
  const r = el.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
};
const tileUnder = () => {
  const p = ray.ray.intersectPlane(floor, new THREE.Vector3());
  if (!p || p.x < 0 || p.z < 0 || p.x >= GRID_W || p.z >= GRID_H) return null;
  return { x: Math.floor(p.x), y: Math.floor(p.z) };
};
/** A chest under the pointer: its lid is about 0.4 above the floor, so aim at that height first. */
const lidPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.4);
const chestUnder = (s: GameState) => {
  for (const pl of [lidPlane, floor]) {
    const p = ray.ray.intersectPlane(pl, new THREE.Vector3());
    const st = p && stationAt(s, Math.floor(p.x), Math.floor(p.z));
    if (st?.kind === 'chest') return st;
  }
  return undefined;
};
let overChest = false;
let down: { x: number; y: number } | null = null;
el.addEventListener('pointermove', (e) => {
  aim(e);
  hover = tileUnder();
  overChest = !getMode() && !!chestUnder(getState());
});
el.addEventListener('pointerleave', () => (hover = null));
el.addEventListener('pointerdown', (e) => (down = { x: e.clientX, y: e.clientY }));
el.addEventListener('pointerup', (e) => {
  // a click, not a camera drag
  if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
  down = null;
  aim(e);
  const m = getMode();
  if (e.button === 2) {
    setMode(m?.type === 'move' && m.uid !== null ? { type: 'move', uid: null } : null);
    return;
  }
  if (e.button !== 0) return;
  if (!m) {
    const hit = ray.intersectObjects(actors.children, true)[0];
    let o: THREE.Object3D | null = hit?.object ?? null;
    while (o && o.userData.smithId === undefined) o = o.parent;
    if (o) select(o.userData.smithId as number);
    else {
      // a click on a chest shows what is in it
      const st = chestUnder(getState());
      if (st) openChest(st.uid);
    }
    return;
  }
  const t = tileUnder();
  if (!t) return;
  if (m.type === 'build') {
    const a = anchorTile(m.kind, t.x, t.y, m.rot);
    if (act((g) => build(g, m.kind, a.x, a.y, m.item, m.rot))) setMode(null);
    return;
  }
  const s = getState();
  if (m.uid === null) {
    const st = stationAt(s, t.x, t.y);
    if (st && !stationBusy(s, st.uid)) setMode({ type: 'move', uid: st.uid, rot: st.rot ?? 0 });
    return;
  }
  const st = s.stations.find((x) => x.uid === m.uid);
  if (!st) return setMode({ type: 'move', uid: null });
  const a = anchorTile(st.kind, t.x, t.y, m.rot);
  if (act((g) => moveStation(g, st.uid, a.x, a.y, m.rot))) setMode({ type: 'move', uid: null });
});

// ghost of the station being placed, with its footprint and work tiles
const grid = new THREE.GridHelper(Math.max(GRID_W, GRID_H), Math.max(GRID_W, GRID_H), '#e8dcc8', '#e8dcc8');
(grid.material as THREE.Material).transparent = true;
(grid.material as THREE.Material).opacity = 0.1;
grid.position.set(Math.max(GRID_W, GRID_H) / 2, 0.01, Math.max(GRID_W, GRID_H) / 2);
const ghost = new THREE.Group();
const ghostMat = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.55, depthWrite: false });
const padMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.35, depthWrite: false });
const workMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.15, depthWrite: false });
const pad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), padMat);
const work = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), workMat);
const ghostModel = new THREE.Group();
ghost.add(pad, work, ghostModel);
scene.add(grid, ghost);
let ghostKey = '';
const drawGhost = (s: GameState) => {
  const m = getMode();
  grid.visible = !!m;
  ghost.visible = false;
  el.style.cursor = m ? 'crosshair' : overChest ? 'pointer' : 'default';
  if (!m || !hover) return;
  let kind: StationKind | null = null;
  let item: ItemId | undefined;
  let ignore: number | undefined;
  if (m.type === 'build') {
    kind = m.kind;
    item = m.item;
  } else if (m.uid !== null) {
    const st = s.stations.find((x) => x.uid === m.uid);
    if (st) [kind, item, ignore] = [st.kind, st.item, st.uid];
  } else {
    // nothing picked up: outline the station under the cursor
    const st = stationAt(s, hover.x, hover.y);
    if (!st) return;
    const f = footprint(st.kind, st.rot);
    ghost.visible = true;
    ghostModel.visible = work.visible = false;
    padMat.color.set(stationBusy(s, st.uid) ? '#d0632b' : '#ff8a3d');
    pad.scale.set(f.w, 1, f.h);
    pad.position.set(st.x + f.w / 2, 0.02, st.y + f.h / 2);
    return;
  }
  if (!kind) return;
  const rot = m.rot ?? 0;
  const a = anchorTile(kind, hover.x, hover.y, rot);
  const f = footprint(kind, rot);
  const ok = canPlace(s, kind, a.x, a.y, ignore, rot);
  const color = ok ? '#8a9a5b' : '#d0632b';
  ghost.visible = ghostModel.visible = work.visible = true;
  padMat.color.set(color);
  workMat.color.set(color);
  ghostMat.color.set(ok ? '#d8cbb4' : '#ff8070');
  pad.scale.set(f.w, 1, f.h);
  pad.position.set(a.x + f.w / 2, 0.02, a.y + f.h / 2);
  const side = [
    [0, 1],
    [-1, 0],
    [0, -1],
    [1, 0],
  ][rot];
  work.scale.set(f.w, 1, f.h);
  work.position.set(a.x + f.w / 2 + side[0] * (rot % 2 ? 1 : 0), 0.02, a.y + f.h / 2 + side[1] * (rot % 2 ? 0 : 1));
  const key = `${kind}:${item ?? ''}`;
  if (key !== ghostKey) {
    ghostKey = key;
    disposeTree(ghostModel);
    ghostModel.clear();
    const [, make] = stationModel(s, { uid: 0, kind, x: 0, y: 0, item });
    const g = make().group;
    g.traverse((c) => {
      const mesh = c as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.material = ghostMat;
        mesh.castShadow = false;
      }
    });
    ghostModel.add(g);
  }
  place(ghostModel, kind, a.x, a.y, rot);
  ghostModel.position.y = 0.02;
};

  return drawGhost;
}
