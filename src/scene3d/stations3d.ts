// Equipment in the 3D scene: which model each station gets, where it stands,
// and keeping the models and lights in step with the game state.

import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { STATION_DEFS, isLightKind, type ItemId, type StationKind } from '../game/data';
import { binCap, binStock, chestCap, chestCount, count, footprint, parseKey, type GameState, type Rot, type Station } from '../game/state';
import { ITEM_ICONS } from '../ui/orderArt';
import { iconSvg, MATERIAL_ICONS } from '../ui/materialIcons';
import { addLevel2 } from './storeModels2';
import { chestModel, crateModel, palletModel, rackModel, showcaseModel } from './storeModels';
import { bloomeryModel } from './bloomery';
import { anvilModel, barrelModel, box, draftingModel, forgeModel, grindstoneModel, mat, smelterModel, storageModel, workbenchModel } from './models';
import { stationCentre } from './smith3d';
import { restModel } from './restModels';
import { LIGHT_LOOK, lightModel } from './lightModels';

export interface View {
  group: THREE.Group;
  key: string;
  coals?: THREE.Mesh;
  light?: THREE.PointLight;
  piece?: THREE.Mesh;
  /** Count tag over a resource storage: icon and how much it holds. */
  tag?: CSS2DObject;
  /** Tag over a station where a smith left finished pieces for a helper (icon of the first, count). */
  tray?: CSS2DObject;
  trayKey?: string;
  smokeT: number;
}

/** Model for a station and a key that changes when its look must change (stock, bellows). */
export function stationModel(s: GameState, st: Station): [string, () => { group: THREE.Group; coals?: THREE.Mesh }] {
  switch (st.kind) {
    case 'forge': {
      const b = s.upgrades.includes('bellows');
      return [`forge:${b}`, () => forgeModel(b)];
    }
    case 'smelter': {
      const b = s.upgrades.includes('bellows');
      const lined = st.lvl === 2;
      return [`smelter:${b}:${lined}`, () => smelterModel(b, lined)];
    }
    case 'bloomery': {
      const b = s.upgrades.includes('bellows');
      return [`bloomery:${b}`, () => bloomeryModel(b)];
    }
    case 'anvil':
      return ['anvil', () => ({ group: anvilModel() })];
    case 'workbench':
      return ['workbench', () => ({ group: workbenchModel() })];
    case 'drafting':
      return ['drafting', () => ({ group: draftingModel() })];
    case 'barrel':
      return ['barrel', () => ({ group: barrelModel() })];
    case 'grindstone':
      return ['grindstone', () => ({ group: grindstoneModel() })];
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
      // ingots and logs are shown piece by piece, other materials as a heap in a crate
      const item = st.item as ItemId;
      const n = binStock(s, st);
      if (item.endsWith('_ingot')) return [`pallet${st.lvl ?? ''}:${item}:${Math.min(n, st.lvl === 2 ? 60 : 30)}`, () => ({ group: (st.lvl === 2 ? addLevel2(palletModel(item, n, true), 'pallet') : palletModel(item, n)) })];
      if (item === 'wood') {
        const logs = Math.ceil(Math.min(n, binCap(st)) / 2);
        return [`rack${st.lvl ?? ''}:${logs}`, () => ({ group: st.lvl === 2 ? addLevel2(rackModel(logs), 'rack') : rackModel(logs) })];
      }
      const fill = Math.round(Math.min(1, n / binCap(st)) * 10) / 10;
      return [`bin${st.lvl ?? ''}:${item}:${fill}`, () => ({ group: st.lvl === 2 ? addLevel2(crateModel(item, fill), 'crate') : crateModel(item, fill) })];
    }
    case 'chest': {
      const n = chestCount(st);
      const f = n === 0 ? 0 : n >= chestCap(st) ? 2 : 1;
      return [`chest${st.lvl ?? ''}:${f}`, () => ({ group: st.lvl === 2 ? addLevel2(chestModel(f), 'chest') : chestModel(f) })];
    }
    case 'showcase': {
      const n = chestCount(st);
      const f = n === 0 ? 0 : n < 4 ? 1 : 2;
      return [`showcase:${f}`, () => ({ group: showcaseModel(f) })];
    }
    default: {
      const kind = st.kind;
      if (isLightKind(kind)) return [kind, () => ({ group: lightModel(kind) })];
      return [kind, () => ({ group: restModel(kind) })];
    }
  }
}

/** Stand a rot-0 model on a station's footprint, turned so its work side faces the smith's tile. */
export function place(obj: THREE.Object3D, kind: StationKind, x: number, y: number, rot: Rot = 0, item?: ItemId) {
  const f = footprint(kind, rot, item);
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
      v = { group: new THREE.Group(), key: '', smokeT: 0 };
      stations.add(v.group);
      if (st.kind === 'forge') {
        v.light = new THREE.PointLight('#ff7a2e', 8, 9, 1.4);
        // point-light shadows cost six renders each: only the first two forges cast them
        v.light.castShadow = [...views.values()].filter((x) => x.light?.castShadow).length < 2;
        v.light.shadow.mapSize.set(256, 256);
        scene.add(v.light);
      } else if (st.kind === 'smelter' || st.kind === 'bloomery') {
        v.light = new THREE.PointLight('#ff7a2e', 0, 5, 1.6);
        scene.add(v.light);
      } else if (st.kind === 'anvil') {
        v.light = new THREE.PointLight('#ff8a3d', 0, 2.5, 2);
        scene.add(v.light);
      } else if (isLightKind(st.kind)) {
        // a lamp lights its reach (STATION_DEFS light, in tiles); no shadows, they cost six renders each
        const look = LIGHT_LOOK[st.kind];
        v.light = new THREE.PointLight(look.color, look.power, STATION_DEFS[st.kind].light, 1.3);
        scene.add(v.light);
      }
      if ((st.kind === 'bin' && st.item) || st.kind === 'chest') {
        // the only label over equipment: storages and chests show what they hold
        const el = document.createElement('div');
        el.className = 'tag3d';
        el.innerHTML = `${iconSvg(MATERIAL_ICONS[st.kind === 'chest' ? 'chest' : st.item!])}<b></b>`;
        v.tag = new CSS2DObject(el);
        scene.add(v.tag);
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
    place(v.group, st.kind, st.x, st.y, st.rot, st.item);
    const c = stationCentre(st);
    if (v.light) v.light.position.set(c.x, lightY(st.kind), c.z);
    if (v.tag) {
      // over a big crate the tag stands above its back wall
      const big = footprint(st.kind, st.rot, st.item).w > 1 && st.kind === 'bin';
      v.tag.position.set(c.x + 0.25, big ? 1.25 : 0.95, c.z - 0.2);
      const b = v.tag.element.querySelector('b')!;
      const n = String(st.kind === 'chest' ? chestCount(st) : binStock(s, st));
      if (b.textContent !== n) b.textContent = n;
      v.tag.element.style.opacity = pickedNow ? '0.35' : '1';
    }
    syncTray(scene, v, st, c);
  }
  for (const [uid, v] of views) {
    if (s.stations.some((st) => st.uid === uid)) continue;
    disposeTree(v.group);
    v.group.removeFromParent();
    v.light?.removeFromParent();
    v.light?.dispose();
    for (const t of [v.tag, v.tray]) {
      if (!t) continue;
      t.element.remove();
      t.removeFromParent();
    }
    views.delete(uid);
  }
}

function lightY(kind: StationKind) {
  if (isLightKind(kind)) return LIGHT_LOOK[kind].y + 0.08;
  return kind === 'forge' ? 1.3 : kind === 'smelter' || kind === 'bloomery' ? 0.5 : 1.1;
}

/** Pieces lying on a showcase (no order wants them yet), or on a station in an old save: a small tag while any lie there. */
function syncTray(scene: THREE.Scene, v: View, st: Station, c: THREE.Vector3) {
  const n = st.kind === 'chest' ? 0 : chestCount(st);
  const first = n > 0 ? parseKey(Object.keys(st.goods!)[0]).item : null;
  const key = first ? `${first}:${n}` : '';
  if (key === (v.trayKey ?? '')) return;
  v.trayKey = key;
  if (!first) {
    if (v.tray) v.tray.element.style.display = 'none';
    return;
  }
  if (!v.tray) {
    const el = document.createElement('div');
    el.className = 'tag3d tray3d';
    v.tray = new CSS2DObject(el);
    scene.add(v.tray);
  }
  const icon = ITEM_ICONS[first];
  v.tray.element.innerHTML = `${icon ? iconSvg(icon) : ''}<b>${n}</b>`;
  v.tray.element.style.display = '';
  v.tray.position.set(c.x, st.kind === 'showcase' ? 2.6 : 1.25, c.z);
}
