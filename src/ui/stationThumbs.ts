// Pictures for the «Мастерская» tiles: the station's own 3D model, rendered once
// off screen from the scene camera's side and kept as a data URL.

import * as THREE from 'three';
import { isLightKind, type FloorKind, type ItemId, type SoonFloor, type StationKind, type WallKind } from '../game/data';
import { bloomeryModel } from '../scene3d/bloomery';
import { anvilModel, barrelModel, draftingModel, forgeModel, grindstoneModel, smelterModel, storageModel, workbenchModel } from '../scene3d/models';
import { smithModel } from '../scene3d/room';
import { addLevel2 } from '../scene3d/storeModels2';
import { chestModel, crateModel, palletModel, rackModel, showcaseModel } from '../scene3d/storeModels';
import { restModel, soonModel, type SoonRest } from '../scene3d/restModels';
import type { ForestKind } from '../game/forestMap';
import { forestPiece } from '../scene3d/forestModels';
import type { MineKind } from '../game/mineMap';
import { minePiece } from '../scene3d/mineModels';
import { lightModel } from '../scene3d/lightModels';
import { wallPiece } from '../scene3d/walls3d';
import { floorPatch } from '../scene3d/floorModels';

/** A piece for the mine's shop tiles. */
export function mineThumb(kind: MineKind) {
  return render(`mine:${kind}`, () => minePiece(kind).group);
}

/** A piece for the forest's shop tiles. */
export function forestThumb(kind: ForestKind) {
  return render(`forest:${kind}`, () => forestPiece(kind).group);
}

/** A «скоро» piece of the rest corner, for its greyed shop tile. */
export function soonThumb(kind: SoonRest) {
  return render(`soon:${kind}`, () => soonModel(kind));
}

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

/** focus: look at this point of the model instead of its whole box, from `dist` away (portraits). */
function render(
  key: string,
  make: () => THREE.Object3D,
  focus?: { at: THREE.Vector3; dist: number; w?: number; h?: number; top?: boolean },
  size?: { w: number; h: number },
) {
  let u = cache.get(key);
  if (u !== undefined) return u;
  const st = getStage();
  if (!st) return '';
  const obj = make();
  st.scene.add(obj);
  // frame the model: look at its centre from the front, a little right and above, as the scene camera does
  const box = new THREE.Box3().setFromObject(obj);
  const centre = focus?.at ?? box.getCenter(new THREE.Vector3());
  const r = box.getBoundingSphere(new THREE.Sphere()).radius;
  const dist = focus?.dist ?? (r / Math.sin(THREE.MathUtils.degToRad(st.camera.fov / 2))) * 0.92;
  const side = focus?.top ? new THREE.Vector3(0, 1, 0.12) : focus ? new THREE.Vector3(0.3, 0.12, 1) : new THREE.Vector3(0.45, 0.75, 1);
  st.camera.position.copy(centre).add(side.normalize().multiplyScalar(dist));
  st.camera.lookAt(centre);
  // a bigger or taller picture (the worker info card) renders at its own size, then back to tiles
  const w = focus?.w ?? size?.w ?? SIZE;
  const h = focus?.h ?? size?.h ?? SIZE;
  st.renderer.setSize(w, h);
  st.camera.aspect = w / h;
  st.camera.updateProjectionMatrix();
  st.renderer.render(st.scene, st.camera);
  u = st.renderer.domElement.toDataURL();
  if (w !== SIZE || h !== SIZE) {
    st.renderer.setSize(SIZE, SIZE);
    st.camera.aspect = 1;
    st.camera.updateProjectionMatrix();
  }
  st.scene.remove(obj);
  obj.traverse((c) => (c as THREE.Mesh).geometry?.dispose());
  cache.set(key, u);
  return u;
}

/** A floor covering seen from above, for the «Пол» tiles. */
export function floorThumb(kind: FloorKind | SoonFloor) {
  return render(`floor:${kind}`, () => {
    const g = new THREE.Group();
    const patch = floorPatch(kind);
    patch.position.set(-2, 0, -2);
    g.add(patch);
    return g;
  }, { at: new THREE.Vector3(0, 0, 0), dist: 6.4, top: true });
}

/** A wall segment for the «Строительство» tiles. */
export function wallThumb(kind: WallKind) {
  return render(`wall:${kind}`, () => wallPiece(kind));
}

/** A big picture of a station for the «Дерево мастерства» info card. */
export function stationShot(kind: StationKind, item?: ItemId, bellows = false, lvl?: 2) {
  return stationThumb(kind, item, bellows, { w: 420, h: 300 }, lvl);
}

/** Picture of a station as it stands in the workshop; storages are shown part full. */
export function stationThumb(kind: StationKind, item?: ItemId, bellows = false, size?: { w: number; h: number }, lvl?: 2) {
  const url = (key: string, make: () => THREE.Object3D) => render(size ? `${key}@big` : key, make, undefined, size);
  switch (kind) {
    case 'forge':
      return url(`forge:${bellows || lvl === 2}`, () => forgeModel(bellows || lvl === 2).group);
    case 'smelter':
      return url(`smelter:${bellows}:${lvl === 2}`, () => smelterModel(bellows, lvl === 2).group);
    case 'bloomery':
      return url('bloomery', () => bloomeryModel().group);
    case 'anvil':
      return url('anvil', anvilModel);
    case 'workbench':
      return url('workbench', workbenchModel);
    case 'drafting':
      return url('drafting', draftingModel);
    case 'barrel':
      return url('barrel', barrelModel);
    case 'grindstone':
      return url('grindstone', grindstoneModel);
    case 'chest':
      return lvl === 2 ? url('chest2', () => addLevel2(chestModel(1), 'chest')) : url('chest', () => chestModel(1));
    case 'showcase':
      return url('showcase', () => showcaseModel(2));
    case 'storage':
      return url('storage', () => storageModel({ ore: 6, coal: 6, wood: 6, ingots: 6 }));
    case 'bin': {
      const it = item ?? 'copper_ingot';
      if (lvl === 2) {
        if (it.endsWith('_ingot')) return url(`pallet2:${it}`, () => addLevel2(palletModel(it, 40, true), 'pallet'));
        if (it === 'wood') return url('rack2', () => addLevel2(rackModel(10), 'rack'));
        return url(`bin2:${it}`, () => addLevel2(crateModel(it, 0.6), 'crate'));
      }
      if (it.endsWith('_ingot')) return url(`pallet:${it}`, () => palletModel(it, 14));
      if (it === 'wood') return url('rack', () => rackModel(10));
      return url(`bin:${it}`, () => crateModel(it, 0.6));
    }
    default:
      return url(kind, () => (isLightKind(kind) ? lightModel(kind) : restModel(kind)));
  }
}


/** A smith from head to boots, facing us, for the worker info card. */
export function smithFull(shirt: string, helper = false) {
  return render(
    `full:${shirt}:${helper}`,
    () => {
      const rig = smithModel(shirt, helper);
      rig.ring.visible = false;
      rig.hammer.visible = false;
      return rig.root;
    },
    { at: new THREE.Vector3(0, 0.6, 0), dist: 3.1, w: 240, h: 360 },
  );
}

/** Head and shoulders of a smith in his shirt, for the worker cards. */
export function smithPortrait(shirt: string, helper = false) {
  return render(
    `portrait:${shirt}:${helper}`,
    () => {
      const rig = smithModel(shirt, helper);
      rig.ring.visible = false;
      // arms down at his sides, hammer out of the picture
      rig.hammer.visible = false;
      return rig.root;
    },
    { at: new THREE.Vector3(0, 0.86, 0), dist: 1.15 },
  );
}
