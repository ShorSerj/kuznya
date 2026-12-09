// Pictures for the «Мастерская» tiles: the station's own 3D model, rendered once
// off screen from the scene camera's side and kept as a data URL.

import * as THREE from 'three';
import type { ItemId, StationKind } from '../game/data';
import { anvilModel, barrelModel, binModel, draftingModel, forgeModel, storageModel, workbenchModel } from '../scene3d/models';
import { smithModel } from '../scene3d/room';
import { chestModel, palletModel, rackModel } from '../scene3d/storeModels';

const SIZE = 160;
const cache = new Map<string, string>();
let stage: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera } | null | undefined;

/** One small renderer for every picture; null when the browser gives no WebGL. */
function getStage() {
  if (stage !== undefined) return stage;
  try {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setSize(SIZE, SIZE);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.45;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#8c9aa6', '#3a2a1c', 1.6));
    const sun = new THREE.DirectionalLight('#ffe2c0', 2.4);
    sun.position.set(3, 6, 5);
    scene.add(sun);
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    stage = { renderer, scene, camera };
  } catch {
    stage = null;
  }
  return stage;
}

function url(key: string, make: () => THREE.Object3D) {
  let u = cache.get(key);
  if (u !== undefined) return u;
  const st = getStage();
  if (!st) return '';
  const obj = make();
  st.scene.add(obj);
  // frame the model: look at its centre from the front, a little right and above, as the scene camera does
  const box = new THREE.Box3().setFromObject(obj);
  const centre = box.getCenter(new THREE.Vector3());
  const r = box.getBoundingSphere(new THREE.Sphere()).radius;
  const dist = r / Math.sin(THREE.MathUtils.degToRad(st.camera.fov / 2)) * 0.92;
  st.camera.position.copy(centre).add(new THREE.Vector3(0.45, 0.75, 1).normalize().multiplyScalar(dist));
  st.camera.lookAt(centre);
  st.renderer.render(st.scene, st.camera);
  u = st.renderer.domElement.toDataURL();
  st.scene.remove(obj);
  obj.traverse((c) => (c as THREE.Mesh).geometry?.dispose());
  cache.set(key, u);
  return u;
}

/** Picture of a station as it stands in the workshop; storages are shown part full. */
export function stationThumb(kind: StationKind, item?: ItemId, bellows = false) {
  switch (kind) {
    case 'forge':
      return url(`forge:${bellows}`, () => forgeModel(bellows).group);
    case 'anvil':
      return url('anvil', anvilModel);
    case 'workbench':
      return url('workbench', workbenchModel);
    case 'drafting':
      return url('drafting', draftingModel);
    case 'barrel':
      return url('barrel', barrelModel);
    case 'chest':
      return url('chest', () => chestModel(1));
    case 'storage':
      return url('storage', () => storageModel({ ore: 6, coal: 6, wood: 6, ingots: 6 }));
    case 'bin': {
      const it = item ?? 'copper_ingot';
      if (it.endsWith('_ingot')) return url(`pallet:${it}`, () => palletModel(it, 14));
      if (it === 'wood') return url('rack', () => rackModel(10));
      return url(`bin:${it}`, () => binModel(it, 0.6));
    }
  }
}

/** A hired smith, for the «Работники» tab. */
export function smithThumb() {
  return url('smith', () => {
    const rig = smithModel('#5f6b3a');
    rig.ring.visible = false;
    return rig.root;
  });
}
