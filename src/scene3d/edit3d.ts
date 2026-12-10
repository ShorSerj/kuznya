// Pointer in the 3D scene: clicking smiths, and building or moving equipment
// on floor tiles (picked by a ray onto the floor), with a ghost of what is placed.

import * as THREE from 'three';
import { BLOCK, GRID_H, GRID_W, PLOT_H, PLOT_W, STATION_DEFS, isFurnishing, isSeat, type ItemId, type StationKind } from '../game/data';
import { build, canPlace, refillBin, refillPlan, edgeKey, layFloor, parseEdge, removeFloor, footprint, moveStation, onPlot, placeWall, removeWall, stationAt, stationBusy, type Edge, type GameState, type Rot } from '../game/state';
import { act, getLocation, getMode, getState, openStore, opensWindow, select, setMode, setWallHover } from '../game/store';
import { disposeTree, place, stationModel } from './stations3d';
import { ICONS as RES_ICONS } from '../ui/ResourceBar';
import { MATERIAL_ICONS, iconSvg } from '../ui/materialIcons';
import { FloorGhost, WallGhost, blockLines, edgeAt } from './wallEdit3d';

/** Top-left tile for a station held centred under the cursor tile. */
function anchorTile(kind: StationKind, hx: number, hy: number, rot: Rot = 0, item?: ItemId) {
  const f = footprint(kind, rot, item);
  return { x: hx - Math.floor((f.w - 1) / 2), y: hy - Math.floor((f.h - 1) / 2) };
}


/** Wire the pointer to the canvas; returns the per-frame ghost update. */
export function attachEditing(el: HTMLCanvasElement, camera: THREE.Camera, scene: THREE.Scene, actors: THREE.Group, walls: THREE.Object3D) {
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
/** The wall line under the pointer: the block edge nearest to where the ray meets the floor. */
const edgeUnder = (): Edge | null => {
  // a tall wall hides the floor line behind it: aim at the wall itself first
  for (const hit of ray.intersectObject(walls, true)) {
    let o: THREE.Object3D | null = hit.object;
    while (o && o.userData.edge === undefined) o = o.parent;
    if (o) return parseEdge(o.userData.edge as string);
  }
  const p = ray.ray.intersectPlane(floor, new THREE.Vector3());
  return p ? edgeAt(p.x, p.z) : null;
};
let hoverEdge: Edge | null = null;
/** The block under the pointer, for floor coverings. */
const blockUnder = () => {
  const p = ray.ray.intersectPlane(floor, new THREE.Vector3());
  if (!p) return null;
  const i = Math.floor(p.x / BLOCK);
  const j = Math.floor((p.z - 1) / BLOCK);
  return i >= 0 && j >= 0 && i < PLOT_W && j < PLOT_H ? { i, j } : null;
};
let hoverBlock: { i: number; j: number } | null = null;
const tileUnder = () => {
  const p = ray.ray.intersectPlane(floor, new THREE.Vector3());
  if (!p || p.x < 0 || p.z < 0 || p.x >= GRID_W || p.z >= GRID_H) return null;
  return { x: Math.floor(p.x), y: Math.floor(p.z) };
};
/** A chest or resource storage under the pointer: their tops are about 0.4 above the floor, so aim at that height first. */
const lidPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.4);
const chestUnder = (s: GameState) => {
  for (const pl of [lidPlane, floor]) {
    const p = ray.ray.intersectPlane(pl, new THREE.Vector3());
    const st = p && stationAt(s, Math.floor(p.x), Math.floor(p.z));
    if (st && opensWindow(st.kind)) return st;
  }
  return undefined;
};
let overChest = false;
// quick refill: a storage under the pointer gets a yellow outline and a hint with the price of filling it up
let hoverBin: number | null = null;
const binTip = document.createElement('div');
binTip.className = 'bin-tip';
binTip.style.display = 'none';
document.body.appendChild(binTip);
let tipKey = '';
const showBinTip = (s: GameState, e: PointerEvent | null) => {
  const st = hoverBin === null ? undefined : s.stations.find((x) => x.uid === hoverBin);
  if (!st || getMode()) {
    binTip.style.display = 'none';
    return;
  }
  const p = refillPlan(s, st.uid);
  const key = `${p.n}:${p.cost}:${p.why}:${p.item}`;
  if (key !== tipKey) {
    tipKey = key;
    const ic = (i: Parameters<typeof iconSvg>[0]) => iconSvg(i, 'tip-icon');
    const item = p.item ? ic(MATERIAL_ICONS[p.item]) : '';
    binTip.innerHTML = p.n === 0
      ? 'Склад полон'
      : `Щелкните правой кнопкой мыши, чтобы пополнить ${p.n}${item} за <span class="${p.why ? 'bad' : ''}">${p.cost}</span>${ic(RES_ICONS.coins)}${p.why ? `<div class="bad">${p.why}</div>` : ''}`;
  }
  binTip.style.display = 'block';
  if (e) {
    binTip.style.left = `${Math.min(e.clientX + 16, window.innerWidth - binTip.offsetWidth - 8)}px`;
    binTip.style.top = `${Math.min(e.clientY + 16, window.innerHeight - binTip.offsetHeight - 8)}px`;
  }
};
const outline = new THREE.LineLoop(
  new THREE.BufferGeometry().setFromPoints([[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, z]) => new THREE.Vector3(x, 0, z))),
  new THREE.LineBasicMaterial({ color: '#ffd400', depthTest: false }),
);
outline.renderOrder = 10;
outline.visible = false;
scene.add(outline);
let down: { x: number; y: number } | null = null;
el.addEventListener('pointermove', (e) => {
  if (getLocation() !== 'forge') return;
  aim(e);
  hover = tileUnder();
  hoverEdge = getMode()?.type === 'wall' ? edgeUnder() : null;
  hoverBlock = getMode()?.type === 'floor' ? blockUnder() : null;
  setWallHover(hoverEdge && onPlot(hoverEdge) ? edgeKey(hoverEdge) : hoverBlock ? `b${hoverBlock.i},${hoverBlock.j}` : null);
  const under = !getMode() ? chestUnder(getState()) : undefined;
  overChest = !!under;
  hoverBin = under?.kind === 'bin' ? under.uid : null;
  showBinTip(getState(), e);
});
el.addEventListener('pointerleave', () => {
  hoverBin = null;
  binTip.style.display = 'none';
  hover = null;
  hoverEdge = null;
  hoverBlock = null;
  setWallHover(null);
});
el.addEventListener('pointerdown', (e) => (down = { x: e.clientX, y: e.clientY }));
el.addEventListener('pointerup', (e) => {
  if (getLocation() !== 'forge') return;
  // a click, not a camera drag
  if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
  down = null;
  aim(e);
  const m = getMode();
  if (e.button === 2) {
    if (!m && hoverBin !== null) {
      const uid = hoverBin;
      act((g) => refillBin(g, uid));
      return;
    }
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
      // a click on a chest or a resource storage opens its window
      const st = chestUnder(getState());
      if (st) openStore(st.uid);
    }
    return;
  }
  if (m.type === 'floor') {
    // the mode stays on: block after block
    const b = blockUnder();
    if (b) act((g) => (m.kind === 'remove' ? removeFloor(g, b.i, b.j) : layFloor(g, b.i, b.j, m.kind)));
    return;
  }
  if (m.type === 'wall') {
    // the mode stays on: a hall is walled in segment by segment
    const e = edgeUnder();
    if (e && onPlot(e)) act((g) => (m.kind === 'remove' ? removeWall(g, e) : placeWall(g, e, m.kind)));
    return;
  }
  const t = tileUnder();
  if (!t) return;
  if (m.type === 'build') {
    const a = anchorTile(m.kind, t.x, t.y, m.rot, m.item);
    if (act((g) => build(g, m.kind, a.x, a.y, m.item, m.rot, m.lvl))) setMode(null);
    return;
  }
  const s = getState();
  if (m.uid === null) {
    const st = stationAt(s, t.x, t.y);
    // of what is built into the wall, only the pickup window moves (along the outer walls)
    if (st && !stationBusy(s, st.uid) && (!STATION_DEFS[st.kind].fixed || st.kind === 'showcase')) setMode({ type: 'move', uid: st.uid, rot: st.rot ?? 0 });
    return;
  }
  const st = s.stations.find((x) => x.uid === m.uid);
  if (!st) return setMode({ type: 'move', uid: null });
  const a = anchorTile(st.kind, t.x, t.y, m.rot, st.item);
  if (act((g) => moveStation(g, st.uid, a.x, a.y, m.rot))) setMode({ type: 'move', uid: null });
});

// ghost of the station being placed, with its footprint and work tiles
// white grid over the floor (rows 1..GRID_H): tiles, and each tile split in four by dashed lines
const grid = new THREE.Group();
grid.add(
  floorLines(1, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.32, depthWrite: false })),
  floorLines(0.5, new THREE.LineDashedMaterial({ color: '#ffffff', transparent: true, opacity: 0.2, dashSize: 0.06, gapSize: 0.06, depthWrite: false })),
);
grid.position.y = 0.012;
// building walls: the big 4x4 blocks in bold lines over the tile grid
const blocks = blockLines();
blocks.position.y = 0.014;
const wallGhost = new WallGhost();
const floorGhost = new FloorGhost();
scene.add(blocks, wallGhost.group, floorGhost.mesh);
const ghost = new THREE.Group();
const ghostMat = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.55, depthWrite: false });
const padMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.35, depthWrite: false });
const workMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.15, depthWrite: false });
const pad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), padMat);
const work = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), workMat);
const ghostModel = new THREE.Group();
// arrows on the work tiles, pointing the way the smith faces the station
const arrows = new THREE.Group();
const arrowMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false });
const arrowGeo = arrowGeometry();
let arrowsKey = '';
// a light fixture shows how far it lights: a yellow circle on the floor around its flame
const reachMat = new THREE.MeshBasicMaterial({ color: '#ffd54a', transparent: true, opacity: 0.12, depthWrite: false });
const reachRingMat = new THREE.MeshBasicMaterial({ color: '#ffd54a', transparent: true, opacity: 0.75, depthWrite: false });
const reach = new THREE.Group();
let reachR = 0;
ghost.add(pad, work, arrows, ghostModel, reach);
scene.add(grid, ghost);
let ghostKey = '';
const drawGhost = (s: GameState) => {
  const m = getMode();
  grid.visible = !!m;
  const walling = m?.type === 'wall';
  const flooring = m?.type === 'floor';
  blocks.visible = walling || flooring;
  floorGhost.draw(s, flooring ? m.kind : null, flooring ? hoverBlock : null);
  (grid.children[1] as THREE.Object3D).visible = !walling && !flooring;
  wallGhost.draw(s, walling ? m.kind : null, walling ? hoverEdge : null);
  ghost.visible = false;
  reach.visible = false;
  const bs = hoverBin === null || m ? undefined : s.stations.find((x) => x.uid === hoverBin);
  outline.visible = !!bs;
  if (bs) {
    const f = footprint(bs.kind, bs.rot, bs.item);
    outline.scale.set(f.w, 1, f.h);
    outline.position.set(bs.x, 0.05, bs.y);
    showBinTip(s, null);
  }
  el.style.cursor = m ? 'crosshair' : overChest ? 'pointer' : 'default';
  if (!m || !hover || m.type === 'wall' || m.type === 'floor') return;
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
    const f = footprint(st.kind, st.rot, st.item);
    ghost.visible = true;
    ghostModel.visible = work.visible = arrows.visible = false;
    padMat.color.set(stationBusy(s, st.uid) ? '#d0632b' : '#ff8a3d');
    pad.scale.set(f.w, 1, f.h);
    pad.position.set(st.x + f.w / 2, 0.02, st.y + f.h / 2);
    return;
  }
  if (!kind) return;
  const rot = m.rot ?? 0;
  const a = anchorTile(kind, hover.x, hover.y, rot, item);
  const f = footprint(kind, rot, item);
  const ok = canPlace(s, kind, a.x, a.y, ignore, rot, item);
  const color = ok ? '#6cc04a' : '#d0632b';
  ghost.visible = ghostModel.visible = work.visible = arrows.visible = true;
  padMat.color.set(color);
  workMat.color.set(color);
  workMat.opacity = 0.35;
  ghostMat.color.set(ok ? '#d8cbb4' : '#ff8070');
  pad.scale.set(f.w, 1, f.h);
  pad.position.set(a.x + f.w / 2, 0.02, a.y + f.h / 2);
  // the work line: a row of tiles on the work side; for a seat, the front half of its own tiles
  // (the gap a worker steps into to sit); food has none
  const seat = isSeat(kind);
  let wx = a.x + (rot === 1 ? -1 : rot === 3 ? f.w : 0);
  let wy = a.y + (rot === 0 ? f.h : rot === 2 ? -1 : 0);
  let ww = rot % 2 ? 1 : f.w;
  let wh = rot % 2 ? f.h : 1;
  if (seat) {
    [wx, wy, ww, wh] = [a.x + (rot === 3 ? 0.5 : 0), a.y + (rot === 0 ? 0.5 : 0), rot % 2 ? 0.5 : f.w, rot % 2 ? f.h : 0.5];
  }
  work.visible = arrows.visible = seat || !isFurnishing(kind);
  work.scale.set(ww, 1, wh);
  work.position.set(wx + ww / 2, 0.02, wy + wh / 2);
  const ak = `${wx}:${wy}:${ww}:${wh}:${rot}`;
  if (ak !== arrowsKey) {
    arrowsKey = ak;
    arrows.clear();
    for (let i = 0; i < ww * 2; i++)
      for (let j = 0; j < wh * 2; j++) {
        const m = new THREE.Mesh(arrowGeo, arrowMat);
        m.position.set(wx + (i + 0.5) / 2, 0.025, wy + (j + 0.5) / 2);
        // the shape points along +x; turn it to face the station (FACING in tiles: x right, y = z down)
        const [dx, dy] = FACING[rot];
        m.rotation.y = -Math.atan2(dy, dx);
        arrows.add(m);
      }
  }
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
  place(ghostModel, kind, a.x, a.y, rot, item);
  ghostModel.position.y = 0.02;
  const r = STATION_DEFS[kind].light ?? 0;
  reach.visible = r > 0;
  if (r > 0) {
    if (r !== reachR) {
      reachR = r;
      disposeTree(reach);
      reach.clear();
      // the ring keeps the same line width whatever the radius
      reach.add(
        new THREE.Mesh(new THREE.CircleGeometry(r, 64).rotateX(-Math.PI / 2), reachMat),
        new THREE.Mesh(new THREE.RingGeometry(r - 0.05, r, 96).rotateX(-Math.PI / 2), reachRingMat),
      );
    }
    reach.position.set(a.x + f.w / 2, 0.03, a.y + f.h / 2);
  }
};

  return drawGhost;
}

/** Which way a smith at the work tiles faces the station, by its turn (x, then z). */
const FACING: [number, number][] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/** Flat arrow lying on the floor, pointing along +x, sized for a half tile. */
function arrowGeometry() {
  const c = 0.5;
  const pts: [number, number][] = [
    [0.34, 0],
    [0, -0.28],
    [0, -0.11],
    [-0.32, -0.11],
    [-0.32, 0.11],
    [0, 0.11],
    [0, 0.28],
  ];
  const shape = new THREE.Shape(pts.map(([u, v]) => new THREE.Vector2(u * c, v * c)));
  // shape is in x/y; lay it on the floor (y up), so shape y becomes -z
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
}

/** Lines over the floor every `step` tiles, x 0..GRID_W, z 1..GRID_H; dashed if the material is. */
function floorLines(step: number, mat: THREE.LineBasicMaterial | THREE.LineDashedMaterial) {
  const v: number[] = [];
  // minor lines only between the major ones
  const minor = step < 1;
  for (let x = 0; x <= GRID_W + 1e-6; x += step) if (!minor || x % 1) v.push(x, 0, 1, x, 0, GRID_H);
  for (let z = 1; z <= GRID_H + 1e-6; z += step) if (!minor || z % 1) v.push(0, 0, z, GRID_W, 0, z);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  const lines = new THREE.LineSegments(g, mat);
  lines.computeLineDistances();
  return lines;
}
