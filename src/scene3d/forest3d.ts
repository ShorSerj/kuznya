// The forest location in 3D: a clearing with a cart, a bedroll, a chopping block and a sawhorse,
// ringed by trees that the woodcutters fell. Its own scene and camera, drawn instead of the forge
// while the player looks at the forest; the game state keeps running either way (Scene3D.ts).

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { DAY_SECONDS, FOREST } from '../game/data';
import { CUT_TREES, FOREST_SPOTS, TREE_BY_ID, WILD_TREES, type ForestTree } from '../game/forestMap';
import { fellSeconds, lumberOf, lumberActivity, type GameState, type Worker } from '../game/state';
import { box, cyl, mat } from './models';
import { PAL, SHIRT_LUMBER, seeded } from './palette';
import { smithModel, type SmithRig } from './room';

const GREENS = ['#2f5a34', '#376b3a', '#27502f', '#3f7440'];
/** How many logs the cart's pile can show. */
const PILE = 36;

/** A pine: trunk and three stacked cones, origin at the foot. */
function pine(t: ForestTree, shade: number) {
  const g = new THREE.Group();
  const k = t.size * 0.8;
  const trunk = cyl(0.11 * k, 0.17 * k, 1.5 * k, mat(PAL.woodDark), 6);
  trunk.position.y = 0.75 * k;
  g.add(trunk);
  const needle = mat(GREENS[shade % GREENS.length], 0.95);
  [
    { r: 1.05, h: 1.3, y: 1.1 },
    { r: 0.8, h: 1.2, y: 1.85 },
    { r: 0.52, h: 1.1, y: 2.5 },
  ].forEach((c) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(c.r * k, c.h * k, 7), needle);
    cone.position.y = (c.y + c.h / 2 - 0.2) * k;
    cone.castShadow = cone.receiveShadow = true;
    g.add(cone);
  });
  g.position.set(t.x, 0, t.y);
  g.rotation.y = t.id * 1.7;
  return g;
}

function stump(t: ForestTree) {
  const g = new THREE.Group();
  const s = cyl(0.19 * t.size, 0.24 * t.size, 0.3, mat(PAL.woodDark), 7);
  s.position.y = 0.15;
  const top = cyl(0.16 * t.size, 0.16 * t.size, 0.02, mat(PAL.woodLight), 7);
  top.position.y = 0.31;
  g.add(s, top);
  g.position.set(t.x, 0, t.y);
  return g;
}

/** A wheel: a drum with a hub, axis along x. */
function wheel(r: number) {
  const g = new THREE.Group();
  const rim = cyl(r, r, 0.09, mat(PAL.wood), 12);
  rim.rotation.z = Math.PI / 2;
  const hub = cyl(r * 0.25, r * 0.25, 0.14, mat(PAL.woodDark), 6);
  hub.rotation.z = Math.PI / 2;
  g.add(rim, hub);
  return g;
}

function cartModel() {
  const g = new THREE.Group();
  const wood = mat(PAL.wood);
  const dark = mat(PAL.woodDark);
  g.add(box(2.1, 0.1, 1.3, dark, 0, 0.5));
  // low sides and the tailboard
  g.add(box(2.1, 0.32, 0.08, wood, 0, 0.6, 0.61), box(2.1, 0.32, 0.08, wood, 0, 0.6, -0.61));
  g.add(box(0.08, 0.32, 1.3, wood, -1.01, 0.6), box(0.08, 0.32, 1.3, wood, 1.01, 0.6));
  for (const x of [-1.2, 1.2]) {
    const w = wheel(0.46);
    w.position.set(x, 0.46, 0);
    g.add(w);
  }
  const axle = cyl(0.05, 0.05, 2.5, dark, 6);
  axle.rotation.z = Math.PI / 2;
  axle.position.y = 0.46;
  g.add(axle);
  // shafts for the cart-horse
  for (const x of [-0.45, 0.45]) {
    const sh = box(0.07, 0.07, 1.7, wood, x, 0.55, 1.4);
    sh.rotation.x = 0.06;
    g.add(sh);
  }
  const pile: THREE.Mesh[] = [];
  const rnd = seeded(5);
  const log = mat(PAL.woodLight);
  const end = mat('#c79a63');
  for (let i = 0; i < PILE; i++) {
    const layer = Math.floor(i / 12);
    const k = i % 12;
    const m = cyl(0.1, 0.1, 0.72, rnd() < 0.3 ? end : log, 6);
    m.rotation.z = Math.PI / 2;
    m.position.set(-0.55 + (k % 6) * 0.22 + layer * 0.05, 0.68 + layer * 0.19 + (k >= 6 ? 0.09 : 0) - 0.03, -0.38 + Math.floor(k / 6) * 0.34 + (rnd() - 0.5) * 0.05);
    m.visible = false;
    pile.push(m);
    g.add(m);
  }
  g.position.set(FOREST_SPOTS.cart.x, 0, FOREST_SPOTS.cart.y);
  g.rotation.y = -0.15;
  return { group: g, pile };
}

function bedrollModel(i: number) {
  const g = new THREE.Group();
  g.add(box(0.62, 0.08, 1.9, mat('#7c6a47'), 0, 0));
  g.add(box(0.56, 0.1, 1.2, mat('#7a3e2c'), 0, 0.07, 0.25));
  g.add(box(0.46, 0.1, 0.32, mat('#d6c9a8'), 0, 0.08, -0.7));
  g.position.set(FOREST_SPOTS.bedroll.x + i * 0.7, 0, FOREST_SPOTS.bedroll.y);
  return g;
}

function axeModel() {
  const g = new THREE.Group();
  g.add(box(0.05, 0.62, 0.05, mat(PAL.wood), 0, -0.1));
  g.add(box(0.05, 0.22, 0.2, mat(PAL.metalMid, 0.45, 0.75), 0, 0.38, 0.08));
  return g;
}

function blockModel() {
  const g = new THREE.Group();
  const b = cyl(0.36, 0.4, 0.55, mat(PAL.woodLight), 9);
  b.position.y = 0.275;
  g.add(b);
  const top = cyl(0.33, 0.33, 0.02, mat('#c79a63'), 9);
  top.position.y = 0.56;
  g.add(top);
  const axe = axeModel();
  axe.position.set(0.05, 0.9, 0);
  axe.rotation.set(0.15, 0.3, 0.5);
  g.add(axe);
  // split halves around it
  const rnd = seeded(11);
  for (let i = 0; i < 6; i++) {
    const h = box(0.12, 0.12, 0.42, mat(PAL.woodLight), 0, 0);
    const a = 0.7 + i * 0.9;
    h.position.set(Math.cos(a) * (0.75 + rnd() * 0.3), 0.06, Math.sin(a) * (0.75 + rnd() * 0.3));
    h.rotation.y = rnd() * 3;
    g.add(h);
  }
  g.position.set(FOREST_SPOTS.block.x, 0, FOREST_SPOTS.block.y);
  return g;
}

function sawhorseModel() {
  const g = new THREE.Group();
  const wood = mat(PAL.wood);
  for (const x of [-0.6, 0.6]) {
    for (const s of [-1, 1]) {
      const leg = box(0.08, 0.85, 0.08, wood, 0, 0);
      leg.position.set(x, 0.4, s * 0.12);
      leg.rotation.x = s * 0.35;
      g.add(leg);
    }
  }
  g.add(box(0.1, 0.1, 0.1, wood, -0.6, 0.78), box(0.1, 0.1, 0.1, wood, 0.6, 0.78));
  const beam = box(1.4, 0.08, 0.1, mat(PAL.woodDark), 0, 0.82);
  g.add(beam);
  // the log being sawn
  const log = cyl(0.17, 0.17, 1.7, mat(PAL.woodLight), 8);
  log.rotation.z = Math.PI / 2;
  log.position.set(0, 1.05, 0);
  g.add(log);
  // sawdust and an off-cut underneath
  const dust = box(0.9, 0.02, 0.3, mat('#d9c18f'), 0.1, 0, 0.1);
  g.add(dust);
  g.position.set(FOREST_SPOTS.sawhorse.x, 0, FOREST_SPOTS.sawhorse.y);
  return g;
}

/** A woodcutter: the smith's figure in a flannel shirt with an axe, a saw and what he carries. */
class Lumberjack3D {
  readonly rig: SmithRig;
  private axe = axeModel();
  private saw = new THREE.Group();
  private bundle = new THREE.Group();
  private label: CSS2DObject;
  private nameEl = document.createElement('div');
  private walkT = 0;
  private swingT = 0;
  private lastX = NaN;
  private lastY = NaN;
  private heading = Math.PI;
  private carryKey = '';

  constructor() {
    this.rig = smithModel(SHIRT_LUMBER, false);
    const { root, body, armR, hammer, ring } = this.rig;
    body.scale.setScalar(1.25);
    hammer.visible = false;
    ring.visible = false;
    this.axe.position.set(0, -0.4, 0.06);
    this.axe.rotation.x = Math.PI / 2;
    armR.add(this.axe);
    // a bow saw: a thin frame and a blade
    this.saw.add(box(0.5, 0.04, 0.03, mat(PAL.metal, 0.4, 0.8), 0, 0), box(0.5, 0.03, 0.03, mat(PAL.wood), 0, 0.14));
    this.saw.add(box(0.03, 0.17, 0.03, mat(PAL.wood), -0.25, 0), box(0.03, 0.17, 0.03, mat(PAL.wood), 0.25, 0));
    this.saw.position.set(0, -0.4, 0.05);
    this.saw.rotation.y = Math.PI / 2;
    this.saw.visible = false;
    armR.add(this.saw);
    this.bundle.position.set(0, 0.62, 0.22);
    body.add(this.bundle);
    const el = document.createElement('div');
    el.className = 'label3d smith';
    el.appendChild(this.nameEl);
    this.label = new CSS2DObject(el);
    this.label.position.set(0, 1.9, 0);
    root.add(this.label);
  }

  /** What he holds: a log across the shoulders, billets, or an armful of firewood. */
  private syncCarry(carry: string | null) {
    if (carry === this.carryKey) return;
    this.carryKey = carry ?? '';
    for (const c of [...this.bundle.children]) {
      this.bundle.remove(c);
      (c as THREE.Mesh).geometry?.dispose();
    }
    const log = mat(PAL.woodLight);
    if (carry === 'log') {
      const l = cyl(0.1, 0.1, 1.5, log, 7);
      l.rotation.set(0.35, 0, Math.PI / 2);
      l.position.set(0, 0.12, 0.05);
      this.bundle.add(l);
    } else if (carry === 'billets') {
      for (let i = 0; i < 3; i++) {
        const l = cyl(0.1, 0.1, 0.38, log, 7);
        l.rotation.z = Math.PI / 2;
        l.position.set(0, i * 0.12 - 0.02, 0.02);
        this.bundle.add(l);
      }
    } else if (carry === 'firewood') {
      for (let i = 0; i < 6; i++) {
        const l = cyl(0.06, 0.06, 0.4, log, 6);
        l.rotation.z = Math.PI / 2;
        l.position.set(0, (i % 3) * 0.1 - 0.02, (i >> 1) * 0.0 + (i % 2) * 0.08);
        this.bundle.add(l);
      }
    }
  }

  update(w: Worker, s: GameState, dt: number) {
    const { root, body, legL, legR, armL, armR } = this.rig;
    const l = lumberOf(w);
    const sleeping = w.state === 'resting' && l.phase === 'toBed' && Math.abs(l.y - FOREST_SPOTS.bedroll.y - 1.1) < 0.05;
    root.position.set(l.x, 0, l.y);
    this.nameEl.textContent = w.name;
    this.label.element.title = lumberActivity(s, w);
    const dx = l.x - this.lastX;
    const dy = l.y - this.lastY;
    const moved = Math.abs(dx) + Math.abs(dy) > 1e-4;
    this.lastX = l.x;
    this.lastY = l.y;

    // what he faces: where he walks, or the thing he works at
    let want = this.heading;
    if (moved) want = Math.atan2(dx, dy);
    else if (l.phase === 'fell' && l.tree !== null) want = Math.atan2(TREE_BY_ID[l.tree].x - l.x, TREE_BY_ID[l.tree].y - l.y);
    else if (l.phase === 'saw') want = Math.atan2(FOREST_SPOTS.sawhorse.x - l.x, FOREST_SPOTS.sawhorse.y - l.y);
    else if (l.phase === 'split') want = Math.atan2(FOREST_SPOTS.block.x - l.x, FOREST_SPOTS.block.y - l.y);
    this.heading += Math.atan2(Math.sin(want - this.heading), Math.cos(want - this.heading)) * Math.min(1, dt * 10);
    root.rotation.y = this.heading;

    this.axe.visible = l.phase !== 'saw';
    this.saw.visible = l.phase === 'saw';
    this.syncCarry(l.carry);

    if (sleeping && !moved) {
      // lying on the bedroll, head to the pillow end
      root.position.set(l.x, 0.14, l.y - 0.35);
      root.rotation.y = 0;
      body.rotation.x = -Math.PI / 2;
      legL.rotation.x = legR.rotation.x = 0;
      armL.rotation.x = armR.rotation.x = 0;
      body.position.y = 0;
      this.axe.visible = false;
      return;
    }
    body.rotation.x = 0;
    if (moved) {
      this.walkT += dt;
      const k = Math.sin(this.walkT * 11);
      legL.rotation.x = k * 0.6;
      legR.rotation.x = -k * 0.6;
      body.position.y = Math.abs(Math.cos(this.walkT * 11)) * 0.04;
    } else {
      this.walkT = 0;
      legL.rotation.x = legR.rotation.x = 0;
      body.position.y = 0;
    }
    if ((l.phase === 'fell' || l.phase === 'split') && !moved) {
      // an axe blow every second or so, quicker for a better axeman
      this.swingT += dt;
      // one blow every FOREST.hit seconds
      const k = (Math.sin((this.swingT * Math.PI * 2) / FOREST.hit) + 1) / 2;
      armR.rotation.x = -0.9 - k * 1.5;
      armL.rotation.x = -0.9 - k * 0.9;
    } else if (l.phase === 'saw' && !moved) {
      this.swingT += dt;
      armR.rotation.x = -1.2 + Math.sin(this.swingT * 7) * 0.45;
      armL.rotation.x = -0.7;
    } else if (l.carry) {
      armL.rotation.x = armR.rotation.x = -1.3;
    } else if (moved) {
      const k = Math.sin(this.walkT * 11);
      armL.rotation.x = -k * 0.5;
      armR.rotation.x = k * 0.5;
    } else {
      armL.rotation.x = armR.rotation.x = 0;
    }
  }

  dispose() {
    this.label.element.remove();
    this.rig.root.removeFromParent();
  }
}

export class Forest3D {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  private fog = new THREE.Fog('#9db8a8', 20, 46);
  private sky = new THREE.Color();
  private day = new THREE.Color('#9db8a8');
  private night = new THREE.Color('#141c2b');
  private hemi = new THREE.HemisphereLight('#d6e8ff', '#4a5a30', 2.4);
  private sun = new THREE.DirectionalLight('#fff0d4', 2.8);
  private cut = new Map<number, { tree: THREE.Group; stump: THREE.Group }>();
  private pile: THREE.Mesh[];
  private figures = new Map<number, Lumberjack3D>();
  private actors = new THREE.Group();
  private beds: THREE.Group[] = [];
  /** Felled logs lying by the sawhorse and billets by the block, shown as many as there are. */
  private logs: THREE.Mesh[] = [];
  private billets: THREE.Mesh[] = [];

  constructor(dom: HTMLElement, aspect: number) {
    this.camera = new THREE.PerspectiveCamera(38, aspect, 0.1, 120);
    this.camera.position.set(0, 15, 10.5);
    this.controls = new OrbitControls(this.camera, dom);
    this.controls.target.set(0, 0.3, 0.2);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = 1.3;
    this.controls.minDistance = 5;
    this.controls.maxDistance = 28;
    this.controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    this.controls.enabled = false;
    this.controls.update();

    const { scene } = this;
    scene.background = this.sky.clone().copy(this.day);
    scene.fog = this.fog;
    scene.add(this.hemi);
    this.sun.position.set(-8, 14, 6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 40 });
    this.sun.shadow.bias = -0.001;
    this.sun.shadow.normalBias = 0.03;
    scene.add(this.sun, this.sun.target);

    // grass all round, a trodden clearing in the middle
    const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 40), mat('#46633a', 1));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    const clearing = new THREE.Mesh(new THREE.CircleGeometry(6.6, 36), mat('#6d5a3f', 1));
    clearing.rotation.x = -Math.PI / 2;
    clearing.position.y = 0.01;
    clearing.scale.set(1.15, 0.9, 1);
    clearing.receiveShadow = true;
    scene.add(clearing);

    const rnd = seeded(3);
    for (const t of WILD_TREES) scene.add(pine(t, Math.floor(rnd() * 4)));
    for (const t of CUT_TREES) {
      const tree = pine(t, Math.floor(rnd() * 4));
      const st = stump(t);
      st.visible = false;
      scene.add(tree, st);
      this.cut.set(t.id, { tree, stump: st });
    }
    const cart = cartModel();
    this.pile = cart.pile;
    scene.add(cart.group, blockModel(), sawhorseModel());
    for (let i = 0; i < 2; i++) {
      const b = bedrollModel(i);
      this.beds.push(b);
      scene.add(b);
    }
    // a few rocks and stumps on the grass beyond the clearing for company
    const stone = mat(PAL.stone);
    for (let i = 0; i < 9; i++) {
      const a = rnd() * Math.PI * 2;
      const r = 5.6 + rnd() * 2;
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16 + rnd() * 0.16, 0), stone);
      m.position.set(Math.cos(a) * r * 1.1, 0.08, Math.sin(a) * r * 0.85);
      m.castShadow = true;
      scene.add(m);
    }
    const wood = mat(PAL.woodLight);
    for (let i = 0; i < 6; i++) {
      const l = cyl(0.15, 0.15, 1.7, wood, 7);
      l.rotation.z = Math.PI / 2;
      l.position.set(FOREST_SPOTS.sawhorse.x + 2.2, 0.15 + Math.floor(i / 3) * 0.28, FOREST_SPOTS.sawhorse.y - 0.5 + (i % 3) * 0.32);
      l.visible = false;
      this.logs.push(l);
      scene.add(l);
    }
    for (let i = 0; i < 12; i++) {
      const b = cyl(0.13, 0.13, 0.36, wood, 7);
      b.position.set(FOREST_SPOTS.block.x + 1.3 + (i % 4) * 0.3, 0.18 + Math.floor(i / 8) * 0.34, FOREST_SPOTS.block.y + 0.9 + (Math.floor(i / 4) % 2) * 0.3);
      b.visible = false;
      this.billets.push(b);
      scene.add(b);
    }
    scene.add(this.actors);
  }

  /** Bring the scene in step with the game state: trees, the cart's pile, the woodcutters, the light of the hour. */
  sync(s: GameState, dt: number) {
    const f = s.forest;
    // trees: a stump where one fell, and the one being felled leans away from the axe
    const falling = new Map<number, Worker>();
    for (const w of s.workers) if (w.role === 'lumberjack' && w.lj?.phase === 'fell' && w.lj.tree !== null) falling.set(w.lj.tree, w);
    for (const [id, o] of this.cut) {
      const down = f.felled[id] !== undefined;
      o.tree.visible = !down;
      o.stump.visible = down;
      const w = falling.get(id);
      if (w && w.lj) {
        const t = TREE_BY_ID[id];
        const p = Math.min(1, w.lj.t / fellSeconds(w));
        // shudders at each blow, then topples in the last part
        const lean = Math.max(0, p - 0.7) / 0.3;
        const dx = t.x - w.lj.x;
        const dy = t.y - w.lj.y;
        const d = Math.hypot(dx, dy) || 1;
        o.tree.quaternion.setFromAxisAngle(new THREE.Vector3(dy / d, 0, -dx / d), lean * lean * 1.4 + Math.sin(w.lj.t * 18) * 0.01 * (1 - lean));
      } else o.tree.quaternion.set(0, 0, 0, 1);
    }
    this.logs.forEach((m, i) => (m.visible = i < (f.logs ?? 0)));
    this.billets.forEach((m, i) => (m.visible = i < (f.billets ?? 0)));
    const shown = Math.ceil((Math.min(f.cart, FOREST.cart) / FOREST.cart) * PILE);
    this.pile.forEach((m, i) => (m.visible = i < shown));
    this.beds.forEach((b, i) => (b.visible = i < Math.max(1, s.workers.filter((w) => w.role === 'lumberjack').length)));

    const crew = s.workers.filter((w) => w.role === 'lumberjack');
    for (const w of crew) {
      let fig = this.figures.get(w.id);
      if (!fig) {
        fig = new Lumberjack3D();
        this.figures.set(w.id, fig);
        this.actors.add(fig.rig.root);
      }
      fig.update(w, s, dt);
    }
    for (const [id, fig] of this.figures) {
      if (crew.some((w) => w.id === id)) continue;
      fig.dispose();
      this.figures.delete(id);
    }

    // light follows the hour: soft morning, bright noon, dusk, then night once the day is over
    const frac = (s.time % DAY_SECONDS) / DAY_SECONDS;
    const dusk = s.dayOver ? 1 : Math.max(0, (frac - 0.8) / 0.2);
    this.sky.copy(this.day).lerp(this.night, dusk * 0.85);
    (this.scene.background as THREE.Color).copy(this.sky);
    this.fog.color.copy(this.sky);
    this.hemi.intensity = 2.4 - dusk * 1.6;
    this.sun.intensity = 2.8 - dusk * 2.4;
    this.sun.color.set(dusk > 0.2 ? '#ffb070' : '#fff0d4');
    const d = this.camera.position.distanceTo(this.controls.target);
    this.fog.near = d + 8;
    this.fog.far = d + 30;
    this.controls.update();
  }

  resize(w: number, h: number) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  dispose() {
    this.controls.dispose();
    this.scene.traverse((o) => {
      (o as THREE.Mesh).geometry?.dispose();
      if (o instanceof CSS2DObject) o.element.remove();
    });
  }
}
