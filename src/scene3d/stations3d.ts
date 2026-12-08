// Equipment in the 3D scene: which model each station gets, where it stands,
// and keeping the models, labels and lights in step with the game state.

import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import type { ItemId, StationKind } from '../game/data';
import { count, footprint, stationName, storageCap, type GameState, type Rot, type Station } from '../game/state';
import { anvilModel, binModel, box, forgeModel, mat, storageModel, workbenchModel } from './models';
import { stationCentre } from './smith3d';

export interface View {
  group: THREE.Group;
  key: string;
  label: CSS2DObject;
  coals?: THREE.Mesh;
  light?: THREE.PointLight;
  piece?: THREE.Mesh;
  smokeT: number;
}

/** Model for a station and a key that changes when its look must change (stock, bellows). */
export function stationModel(s: GameState, st: Station): [string, () => { group: THREE.Group; coals?: THREE.Mesh }] {
  switch (st.kind) {
    case 'forge': {
      const b = s.upgrades.includes('bellows');
      return [`forge:${b}`, () => forgeModel(b)];
    }
    case 'anvil':
      return ['anvil', () => ({ group: anvilModel() })];
    case 'workbench':
      return ['workbench', () => ({ group: workbenchModel() })];
    case 'storage': {
      const stock = {
        ore: count(s, 'copper_ore'),
        coal: count(s, 'coal'),
        wood: count(s, 'wood'),
        ingots: count(s, 'copper_ingot') + count(s, 'bronze_ingot'),
      };
      return [`storage:${JSON.stringify(stock)}`, () => ({ group: storageModel(stock) })];
    }
    case 'bin': {
      const item = st.item as ItemId;
      const fill = Math.round((count(s, item) / Math.max(1, storageCap(s, item))) * 10) / 10;
      return [`bin:${item}:${fill}`, () => ({ group: binModel(item, fill) })];
    }
  }
}

/** Stand a rot-0 model on a station's footprint, turned so its work side faces the smith's tile. */
export function place(obj: THREE.Object3D, kind: StationKind, x: number, y: number, rot: Rot = 0) {
  const f = footprint(kind, rot);
  obj.position.set(x + f.w / 2, 0, y + f.h / 2);
  obj.rotation.y = (-rot * Math.PI) / 2;
}

export function disposeTree(o: THREE.Object3D) {
  o.traverse((c) => (c as THREE.Mesh).geometry?.dispose());
}

const dimMat = new THREE.MeshStandardMaterial({ color: '#8a7f73', transparent: true, opacity: 0.3, depthWrite: false });

/** Add, rebuild and remove station models; the picked one (being moved) is drawn faint. */
export function syncStations(scene: THREE.Scene, stations: THREE.Group, views: Map<number, View>, s: GameState, picked: number | null) {

  for (const st of s.stations) {
    const [key, make] = stationModel(s, st);
    let v = views.get(st.uid);
    if (!v) {
      const el = document.createElement('div');
      el.className = 'label3d station';
      const label = new CSS2DObject(el);
      v = { group: new THREE.Group(), key: '', label, smokeT: 0 };
      stations.add(v.group);
      scene.add(label);
      if (st.kind === 'forge') {
        v.light = new THREE.PointLight('#ff7a2e', 8, 9, 1.4);
        // point-light shadows cost six renders each: only the first two forges cast them
        v.light.castShadow = [...views.values()].filter((x) => x.light?.castShadow).length < 2;
        v.light.shadow.mapSize.set(256, 256);
        scene.add(v.light);
      } else if (st.kind === 'anvil') {
        v.light = new THREE.PointLight('#ff8a3d', 0, 2.5, 2);
        scene.add(v.light);
      }
      views.set(st.uid, v);
    }
    const pickedNow = st.uid === picked;
    const wantKey = pickedNow ? `${key}:picked` : key;
    if (v.key !== wantKey) {
      disposeTree(v.group);
      v.group.clear();
      const m = make();
      v.group.add(m.group);
      v.coals = m.coals;
      if (st.kind === 'anvil') {
        v.piece = box(0.22, 0.04, 0.07, mat('#ff8a3d', 0.6, 0, '#ff6a20'), -0.06, 0.82, 0);
        v.group.add(v.piece);
      }
      if (pickedNow) v.group.traverse((c) => ((c as THREE.Mesh).isMesh ? ((c as THREE.Mesh).material = dimMat) : null));
      v.key = wantKey;
    }
    place(v.group, st.kind, st.x, st.y, st.rot);
    v.label.element.textContent = stationName(st);
    const c = stationCentre(st);
    v.label.position.set(c.x, st.kind === 'forge' ? 2.0 : st.kind === 'storage' ? 1.5 : 1.15, c.z);
    if (v.light) v.light.position.set(c.x, st.kind === 'forge' ? 1.3 : 1.1, c.z);
  }
  for (const [uid, v] of views) {
    if (s.stations.some((st) => st.uid === uid)) continue;
    disposeTree(v.group);
    v.group.removeFromParent();
    v.label.element.remove();
    v.label.removeFromParent();
    v.light?.removeFromParent();
    v.light?.dispose();
    views.delete(uid);
  }
}
