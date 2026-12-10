// The forest location in 3D: a clearing with a cart, a bedroll, a chopping block and a sawhorse,
// ringed by trees that the woodcutters fell. Its own scene and camera, drawn instead of the forge
// while the player looks at the forest; the game state keeps running either way (Scene3D.ts).

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { DAY_SECONDS, FOREST } from '../game/data';
import { CLEARING, CUT_TREES, FOREST_DEFS, TREE_BY_ID, WILD_TREES, centreOf, type ForestKind } from '../game/forestMap';
import { fellSeconds, itemsOf, type GameState, type Worker } from '../game/state';
import { PILE, forestPiece, pine, stump } from './forestModels';
import { Lumberjack3D } from './lumberjack3d';
import { mat } from './models';
import { PAL, seeded } from './palette';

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
  private figures = new Map<number, Lumberjack3D>();
  private actors = new THREE.Group();
  /** The pieces on the clearing by uid: their model and the parts that follow the state. */
  private items = new Map<number, { kind: ForestKind; group: THREE.Group; part: ReturnType<typeof forestPiece>; light?: THREE.PointLight }>();
  /** Tile lines over the clearing while building. */
  readonly grid: THREE.LineSegments;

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
    // tile lines over the clearing, shown while building
    const pts: number[] = [];
    for (let i = -8; i < 8; i++) {
      for (let j = -7; j < 7; j++) {
        if (!(((i + 0.5) / CLEARING.rx) ** 2 + ((j + 0.5) / CLEARING.ry) ** 2 <= 1)) continue;
        pts.push(i, 0.03, j, i + 1, 0.03, j, i, 0.03, j, i, 0.03, j + 1, i + 1, 0.03, j, i + 1, 0.03, j + 1, i, 0.03, j + 1, i + 1, 0.03, j + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.grid = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35 }));
    this.grid.visible = false;
    scene.add(this.grid);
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
    this.syncItems(s);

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

  /** Pieces on the clearing: added, moved, turned and taken down as the state says; piles and fires follow it. */
  private syncItems(s: GameState) {
    const list = itemsOf(s);
    for (const it of list) {
      let o = this.items.get(it.uid);
      if (!o) {
        const part = forestPiece(it.kind);
        const group = new THREE.Group();
        group.add(part.group);
        let light: THREE.PointLight | undefined;
        if (it.kind === 'torch' || it.kind === 'campfire') {
          light = new THREE.PointLight('#ff9a4a', 0, 9, 1.6);
          light.position.set(0, it.kind === 'torch' ? 1.9 : 0.6, 0);
          group.add(light);
        }
        o = { kind: it.kind, group, part, light };
        this.items.set(it.uid, o);
        this.scene.add(group);
      }
      const c = centreOf(it);
      o.group.position.set(c.x, 0, c.y);
      o.group.rotation.y = (it.rot * Math.PI) / 2;
    }
    for (const [uid, o] of this.items) {
      if (list.some((i) => i.uid === uid)) continue;
      this.scene.remove(o.group);
      o.group.traverse((c) => (c as THREE.Mesh).geometry?.dispose());
      this.items.delete(uid);
    }
    // the piles show on the first piece of their kind; the others stand bare
    const f = s.forest;
    const first = (k: ForestKind) => list.find((i) => i.kind === k)?.uid;
    const shown = Math.ceil((Math.min(f.cart, FOREST.cart) / FOREST.cart) * PILE);
    for (const [uid, o] of this.items) {
      const p = o.part as { pile?: THREE.Mesh[]; logs?: THREE.Mesh[]; billets?: THREE.Mesh[]; flame?: THREE.Mesh };
      const main = uid === first(o.kind);
      p.pile?.forEach((m, i) => (m.visible = main && i < shown));
      p.logs?.forEach((m, i) => (m.visible = main && i < (f.logs ?? 0)));
      p.billets?.forEach((m, i) => (m.visible = main && i < (f.billets ?? 0)));
      if (o.light) {
        // fires burn at all hours, a little uneven
        o.light.intensity = (2.2 + Math.sin(s.time * 9 + uid) * 0.3 + Math.sin(s.time * 23 + uid) * 0.2) * (FOREST_DEFS[o.kind].price > 100 ? 1 : 1.2);
        if (p.flame) p.flame.scale.y = 0.9 + Math.sin(s.time * 12 + uid) * 0.15;
      }
    }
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
