// The workshop in 3D (Three.js): the game state drawn as low-poly models.
// Its frame loop drives tick().

import { shirtFor } from './palette';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { BLOCK, isLightKind } from '../game/data';
import { playStrike, setForgeLevel } from '../audio/sound';
import { enclosedBlocks, hallOf, type Station } from '../game/state';
import { advance, getLocation, getMode, getSelected, getState, isPaused } from '../game/store';
import { Forest3D } from './forest3d';
import { Mine3D } from './mine3d';
import { attachMineEditing } from './mineEdit3d';
import { attachForestEditing } from './forestEdit3d';
import { onStrike } from './strike';
import { attachEditing } from './edit3d';
import { Effects3D } from './fx3d';
import { LIGHT_LOOK } from './lightModels';
import { Building3D } from './walls3d';
import { Smith3D, stationCentre, stationOf } from './smith3d';
import { syncStations, type View } from './stations3d';


export function createScene3D(host: HTMLElement) {
  // fills its host and follows its size
  const W = host.clientWidth || 960;
  const H = host.clientHeight || 640;
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(W, H);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.45;
  const wrap = document.createElement('div');
  wrap.className = 'scene3d';
  wrap.appendChild(renderer.domElement);
  const labels = new CSS2DRenderer();
  labels.setSize(W, H);
  labels.domElement.className = 'labels3d';
  wrap.appendChild(labels.domElement);
  // the forest has its own labels layer: only the scene on view shows its names
  const forestLabels = new CSS2DRenderer();
  forestLabels.setSize(W, H);
  forestLabels.domElement.className = 'labels3d';
  forestLabels.domElement.style.display = 'none';
  wrap.appendChild(forestLabels.domElement);
  host.appendChild(wrap);
  renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#120d0a');
  // Fog only hides the dark beyond the walls: it follows the zoom (see fitFog), so the room stays readable when zoomed out.
  const fog = new THREE.Fog('#120d0a', 14, 28);
  scene.fog = fog;
  // look at the middle of the hall, wherever it has grown on the plot
  // the walled part if there is one, else the whole plot
  const walled = enclosedBlocks(getState().walls);
  const blocks = [...(walled.size ? walled : hallOf())].map((k) => k.split(',').map(Number));
  const span = (n: 0 | 1) => (blocks.length ? [Math.min(...blocks.map((b) => b[n])), Math.max(...blocks.map((b) => b[n])) + 1] : [0, 1]);
  const [x0, x1] = span(0);
  const [y0, y1] = span(1);
  const centre = new THREE.Vector3(((x0 + x1) / 2) * BLOCK, 0, 1 + ((y0 + y1) / 2) * BLOCK + 0.8);
  const camera = new THREE.PerspectiveCamera(38, W / H, 0.1, 100);
  camera.position.set(centre.x + 0.8, 8.6, centre.z + 9.4);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(centre).setY(0.3);
  controls.enableDamping = true;
  controls.maxPolarAngle = 1.3;
  controls.minDistance = 4;
  // far enough to see the whole plot when building
  controls.maxDistance = 34;
  controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
  controls.update();
  const fitFog = () => {
    const d = camera.position.distanceTo(controls.target);
    fog.near = d + 5;
    fog.far = d + 22;
  };
  const forest = new Forest3D(renderer.domElement, W / H);
  const drawForestGhost = attachForestEditing(renderer.domElement, forest);
  const mine = new Mine3D(renderer.domElement, W / H);
  const drawMineGhost = attachMineEditing(renderer.domElement, mine);
  const resize = new ResizeObserver(() => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    labels.setSize(w, h);
    forestLabels.setSize(w, h);
    forest.resize(w, h);
    mine.resize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  });
  resize.observe(host);

  const building = new Building3D();
  building.sync(getState());
  scene.add(building.group);
  // the starting hall's back window, where the daylight and the dust in it come from
  const room = { window: new THREE.Vector3(6, 1.4, 1) };
  // brighter fill than a real smithy would have: the room must read before any lamp is bought
  scene.add(new THREE.HemisphereLight('#a3abb2', '#5a4430', 2.6));
  // cold daylight through the window in the back wall
  const sun = new THREE.DirectionalLight('#b4c4d0', 2.6);
  sun.position.set(room.window.x + 2, 9, -4);
  sun.target.position.set(room.window.x - 1, 0, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.001;
  // keeps wall tops and beams free of shadow acne (the stair-step dark pixels)
  sun.shadow.normalBias = 0.03;
  const sunFrom = sun.position.clone().sub(sun.target.position);
  let shadowFor = '';
  /** The shadow map covers the hall only, however it grows: no wider than needed, so it stays sharp. */
  const fitSun = () => {
    const b = building.hallBox();
    const k = `${b.x0},${b.x1},${b.z0},${b.z1}`;
    if (k === shadowFor) return;
    shadowFor = k;
    const r = Math.hypot(b.x1 - b.x0, b.z1 - b.z0) / 2 + 2;
    sun.target.position.set((b.x0 + b.x1) / 2, 0, (b.z0 + b.z1) / 2);
    sun.position.copy(sun.target.position).add(sunFrom);
    Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: sunFrom.length() + r + 4 });
    sun.shadow.camera.updateProjectionMatrix();
  };
  fitSun();
  scene.add(sun, sun.target);
  const fx = new Effects3D(room.window);
  scene.add(fx.group);

  const stations = new THREE.Group();
  const actors = new THREE.Group();
  scene.add(stations, actors);
  const views = new Map<number, View>();
  const drawGhost = attachEditing(renderer.domElement, camera, scene, actors, building.walls);
  const smiths = new Map<number, Smith3D>();
  const strikeAt = (st: Station) => stationCentre(st).setY(0.85);
  const offStrike = onStrike((q) => {
    const s = getState();
    const w = s.workers.find((x) => x.isPlayer && x.state === 'minigame');
    const st = w && stationOf(s, w);
    if (!st) return;
    fx.sparks(strikeAt(st), q === 'perfect' ? 30 : q === 'good' ? 18 : q === 'crack' ? 4 : 8, q === 'perfect' ? 1.3 : 1);
  });

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const paused = isPaused();
    const dt = paused ? 0 : Math.min(clock.getDelta(), 0.1);
    if (paused) clock.getDelta();
    const s = getState();
    if (!paused) advance(s, dt);
    // the forge keeps running while the forest is on view; only what is drawn changes
    const where = getLocation();
    const inForest = where === 'forest';
    const inMine = where === 'mine';
    controls.enabled = where === 'forge';
    forest.controls.enabled = inForest;
    mine.controls.enabled = inMine;
    labels.domElement.style.display = where === 'forge' ? '' : 'none';
    forestLabels.domElement.style.display = where === 'forge' ? 'none' : '';
    if (inMine) {
      mine.sync(s, dt);
      drawMineGhost(s);
      renderer.render(mine.scene, mine.camera);
      forestLabels.render(mine.scene, mine.camera);
      return;
    }
    if (inForest) {
      forest.sync(s, dt);
      drawForestGhost(s);
      renderer.render(forest.scene, forest.camera);
      forestLabels.render(forest.scene, forest.camera);
      return;
    }
    const m = getMode();
    building.sync(s);
    fitSun();
    syncStations(scene, stations, views, s, m?.type === 'move' ? m.uid : null);
    drawGhost(s);
    fitFog();

    const busy = new Set(s.workers.filter((w) => w.state === 'working' || w.state === 'minigame').map((w) => stationOf(s, w)?.uid));
    const flicker = 0.85 + 0.1 * Math.sin(s.time * 7.3) + 0.05 * Math.sin(s.time * 17.1);
    let anyForge = false;
    for (const st of s.stations) {
      const v = views.get(st.uid)!;
      const on = busy.has(st.uid);
      if (st.kind === 'forge') {
        anyForge ||= on;
        v.light!.intensity = (on ? 9 : 4) * flicker;
        (v.coals!.material as THREE.MeshStandardMaterial).emissiveIntensity = (on ? 2.2 : 1.1) * flicker;
        v.smokeT -= dt;
        if (v.smokeT <= 0) {
          v.smokeT = on ? 0.2 : 0.6;
          fx.smokeAt(stationCentre(st).setY(2.9).add(new THREE.Vector3(0, 0, -0.22).applyAxisAngle(THREE.Object3D.DEFAULT_UP, v.group.rotation.y)));
        }
        if (on && Math.random() < dt * 4) fx.sparks(stationCentre(st).setY(0.8), 2, 0.5);
      } else if (st.kind === 'smelter' || st.kind === 'bloomery') {
        // dull glow at rest, bright and smoking from the throat while a melt is on
        anyForge ||= on;
        v.light!.intensity = (on ? 5 : 0.6) * flicker;
        (v.coals!.material as THREE.MeshStandardMaterial).emissiveIntensity = (on ? 2.4 : 0.5) * flicker;
        v.smokeT -= dt;
        if (on && v.smokeT <= 0) {
          v.smokeT = 0.25;
          fx.smokeAt(stationCentre(st).setY(2.3).add(new THREE.Vector3(0, 0, -0.25).applyAxisAngle(THREE.Object3D.DEFAULT_UP, v.group.rotation.y)));
        }
      } else if (st.kind === 'anvil') {
        v.light!.intensity = on ? 2.5 * flicker : 0;
        if (v.piece) v.piece.visible = on;
      } else if (isLightKind(st.kind)) {
        // each flame on its own beat, so a row of lamps does not pulse together
        const look = LIGHT_LOOK[st.kind];
        const t = s.time + st.uid * 1.7;
        const f = 1 - look.flicker + look.flicker * (0.6 * Math.sin(t * 9.1) + 0.4 * Math.sin(t * 23.7));
        v.light!.intensity = look.power * f;
      } else if (st.kind === 'barrel' && on) {
        // steam off the hot blade
        v.smokeT -= dt;
        if (v.smokeT <= 0) {
          v.smokeT = 0.1;
          fx.smokeAt(stationCentre(st).setY(0.75));
        }
      }
    }
    setForgeLevel(anyForge && !paused ? 1 : 0);

    for (const w of s.workers) {
      // woodcutters and miners live in their own scenes
      if (w.role === 'lumberjack' || w.role === 'miner') continue;
      let sm = smiths.get(w.id);
      if (!sm) {
        sm = new Smith3D(w.id, shirtFor(w), w.role === 'helper');
        smiths.set(w.id, sm);
        actors.add(sm.rig.root);
      }
      if (sm.update(w, s, dt, getSelected() === w.id)) {
        const st = stationOf(s, w);
        if (st) fx.sparks(strikeAt(st), 12);
        playStrike('good', w.isPlayer ? 0.5 : 0.3);
      }
    }
    for (const [id, sm] of smiths) {
      if (s.workers.some((w) => w.id === id)) continue;
      sm.dispose();
      smiths.delete(id);
    }
    fx.update(dt);
    controls.update();
    renderer.render(scene, camera);
    labels.render(scene, camera);
  });

  return () => {
    offStrike();
    resize.disconnect();
    renderer.setAnimationLoop(null);
    controls.dispose();
    forest.dispose();
    mine.dispose();
    scene.traverse((o) => {
      (o as THREE.Mesh).geometry?.dispose();
      if (o instanceof CSS2DObject) o.element.remove();
    });
    renderer.dispose();
    wrap.remove();
  };
}
