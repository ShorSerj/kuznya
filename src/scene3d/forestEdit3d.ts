// Pointer in the forest: building on the clearing («Мастерская» in the forest). A ray from the forest camera onto the ground
// gives the tile; clicks place, pick up and set down, or take down pieces; a ghost footprint shows green where it fits, red where not.

import * as THREE from 'three';
import { FOREST_DEFS, sizeOf, tilesOfItem, type ForestKind } from '../game/forestMap';
import { buildForest, forestPlaceBlocker, itemsOf, moveForest, removeForest, type GameState, type Rot } from '../game/state';
import { act, getLocation, getMode, getState, setMode } from '../game/store';
import type { Forest3D } from './forest3d';

/** Top-left tile of a piece held centred under the cursor tile. */
function anchor(kind: ForestKind, rot: Rot, i: number, j: number) {
  const s = sizeOf(kind, rot);
  return { x: i - Math.floor((s.w - 1) / 2), y: j - Math.floor((s.h - 1) / 2) };
}

/** Wire the pointer to the canvas; returns the per-frame ghost update. */
export function attachForestEditing(el: HTMLCanvasElement, forest: Forest3D) {
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let hover: { i: number; j: number } | null = null;
  let down: { x: number; y: number } | null = null;

  const ghostMat = new THREE.MeshBasicMaterial({ color: '#3ad03a', transparent: true, opacity: 0.55, depthTest: false });
  const ghost = new THREE.Mesh(new THREE.BoxGeometry(1, 0.08, 1), ghostMat);
  ghost.renderOrder = 10;
  ghost.visible = false;
  forest.scene.add(ghost);

  const aim = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), forest.camera);
    const p = new THREE.Vector3();
    hover = ray.ray.intersectPlane(ground, p) ? { i: Math.floor(p.x), j: Math.floor(p.z) } : null;
  };
  /** The piece covering the hovered tile. */
  const under = (s: GameState) => (hover ? itemsOf(s).find((it) => tilesOfItem(it.kind, it.x, it.y, it.rot).some(([i, j]) => i === hover!.i && j === hover!.j)) : undefined);

  el.addEventListener('pointermove', (e) => {
    if (getLocation() === 'forest') aim(e);
  });
  el.addEventListener('pointerleave', () => (hover = null));
  el.addEventListener('pointerdown', (e) => (down = { x: e.clientX, y: e.clientY }));
  el.addEventListener('pointerup', (e) => {
    if (getLocation() !== 'forest') return;
    // a click, not a camera drag
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
    down = null;
    aim(e);
    const m = getMode();
    if (m?.type !== 'forest') return;
    if (e.button === 2) return setMode(null);
    if (e.button !== 0 || !hover) return;
    const s = getState();
    const { i, j } = hover;
    if (m.kind === 'remove') {
      const it = under(s);
      if (it) act((g) => removeForest(g, it.uid));
    } else if (m.kind === 'move') {
      if (m.uid == null) {
        const it = under(s);
        if (it) setMode({ type: 'forest', kind: 'move', uid: it.uid, rot: it.rot });
        return;
      }
      const it = itemsOf(s).find((o) => o.uid === m.uid);
      if (!it) return setMode({ type: 'forest', kind: 'move', uid: null });
      const a = anchor(it.kind, m.rot ?? 0, i, j);
      if (act((g) => moveForest(g, it.uid, a.x, a.y, m.rot ?? 0))) setMode({ type: 'forest', kind: 'move', uid: null });
    } else {
      const a = anchor(m.kind, m.rot ?? 0, i, j);
      if (act((g) => buildForest(g, m.kind as ForestKind, a.x, a.y, m.rot ?? 0)) && getState().coins < FOREST_DEFS[m.kind].price) setMode(null);
    }
  });

  return (s: GameState) => {
    const m = getMode();
    const on = getLocation() === 'forest' && m?.type === 'forest';
    forest.grid.visible = on;
    ghost.visible = false;
    if (!on || !hover) return;
    if (m.kind === 'remove' || (m.kind === 'move' && m.uid == null)) {
      const it = under(s);
      if (!it) return;
      const sz = sizeOf(it.kind, it.rot);
      ghostMat.color.set(m.kind === 'remove' ? '#e04a3a' : '#f0c860');
      ghost.scale.set(sz.w, 1, sz.h);
      ghost.position.set(it.x + sz.w / 2, 0.06, it.y + sz.h / 2);
      ghost.visible = true;
      return;
    }
    const held = m.kind === 'move' ? itemsOf(s).find((o) => o.uid === m.uid) : undefined;
    const kind = m.kind === 'move' ? held?.kind : m.kind;
    if (!kind) return;
    const rot = m.rot ?? 0;
    const a = anchor(kind, rot, hover.i, hover.j);
    const sz = sizeOf(kind, rot);
    ghostMat.color.set(forestPlaceBlocker(s, kind, a.x, a.y, rot, held?.uid) === null ? '#3ad03a' : '#e04a3a');
    ghost.scale.set(sz.w, 1, sz.h);
    ghost.position.set(a.x + sz.w / 2, 0.06, a.y + sz.h / 2);
    ghost.visible = true;
  };
}
