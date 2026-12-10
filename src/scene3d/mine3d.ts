// The mine location in 3D: a cramped cave with an ore wagon, a bedroll and a crushing stone, ringed by ore veins that the
// miners break. Its own scene and camera, drawn instead of the forge while the player looks at the mine; the game state
// keeps running either way (Scene3D.ts). Dark: only lamps and a dim glow from above light it.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { MINE } from '../game/data';
import { CAVE, MINE_ORES, VEINS, centreOf, type MineKind } from '../game/mineMap';
import { digTime, mineItems, type GameState } from '../game/state';
import { Miner3D } from './miner3d';
import { minePiece, veinModel } from './mineModels';
import { mat, rock } from './models';
import { seeded } from './palette';

export class Mine3D {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  private veins = new Map<number, ReturnType<typeof veinModel>>();
  private figures = new Map<number, Miner3D>();
  private actors = new THREE.Group();
  private items = new Map<number, { kind: MineKind; group: THREE.Group; part: ReturnType<typeof minePiece>; light?: THREE.PointLight }>();
  /** Tile lines over the cave floor while building. */
  readonly grid: THREE.LineSegments;

  constructor(dom: HTMLElement, aspect: number) {
    this.camera = new THREE.PerspectiveCamera(38, aspect, 0.1, 100);
    this.camera.position.set(0, 12.5, 8.5);
    this.controls = new OrbitControls(this.camera, dom);
    this.controls.target.set(0, 0.3, 0);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = 1.3;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 22;
    this.controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    this.controls.enabled = false;
    this.controls.update();

    const { scene } = this;
    scene.background = new THREE.Color('#0b0907');
    scene.fog = new THREE.Fog('#0b0907', 16, 34);
    // no sun underground: a dim glow from the shaft above, so the cave is never pitch black
    scene.add(new THREE.HemisphereLight('#b4bac6', '#54463a', 2.6));
    const shaft = new THREE.DirectionalLight('#dfe5f0', 1.8);
    shaft.position.set(-3, 12, 4);
    shaft.castShadow = true;
    shaft.shadow.mapSize.set(2048, 2048);
    Object.assign(shaft.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 30 });
    shaft.shadow.bias = -0.001;
    shaft.shadow.normalBias = 0.03;
    scene.add(shaft, shaft.target);

    // the floor: beaten earth in an ellipse, rock all round
    const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 40), mat('#3a332d', 1));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(1, 36), mat('#6a5b4a', 1));
    inner.rotation.x = -Math.PI / 2;
    inner.position.y = 0.01;
    inner.scale.set(CAVE.rx + 0.3, CAVE.ry + 0.3, 1);
    inner.receiveShadow = true;
    scene.add(inner);

    // the wall: boulders in rings, taller on the outside, timber supports between the veins
    const rnd = seeded(77);
    const stone = [mat('#4d463f', 1), mat('#433d37', 1), mat('#58504a', 1)];
    for (let ring = 0; ring < 3; ring++) {
      const n = 26 + ring * 8;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rnd() * 0.1;
        const k = CAVE.rx + 1.6 + ring * 1.7 + rnd() * 0.5;
        const r = rock(0.9 + rnd() * 0.7 + ring * 0.25, stone[Math.floor(rnd() * 3)], rnd);
        r.position.set(Math.cos(a) * k * 1.0, 0.5 + ring * 0.5, Math.sin(a) * k * (CAVE.ry / CAVE.rx + 0.08));
        // low on the camera's side (south), so the miners at the south veins stay in view
        r.scale.y = (1.4 + ring * 0.5) * (Math.sin(a) > 0 ? 0.4 : 1);
        r.rotation.y = rnd() * 3;
        scene.add(r);
      }
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.55;
      // none on the camera's side: a tall prop there would hide a miner
      if (Math.sin(a) > 0.2) continue;
      const p = minePiece('prop').group;
      p.position.set(Math.cos(a) * (CAVE.rx + 0.2), 0, Math.sin(a) * (CAVE.ry + 0.2));
      p.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a)) + Math.PI / 2;
      scene.add(p);
    }
    for (const v of VEINS) {
      const m = veinModel(v);
      this.veins.set(v.id, m);
      scene.add(m.group);
    }
    // tile lines over the floor, shown while building
    const pts: number[] = [];
    for (let i = -6; i < 6; i++) {
      for (let j = -5; j < 5; j++) {
        if (!(((i + 0.5) / CAVE.rx) ** 2 + ((j + 0.5) / CAVE.ry) ** 2 <= 1)) continue;
        pts.push(i, 0.03, j, i + 1, 0.03, j, i, 0.03, j, i, 0.03, j + 1, i + 1, 0.03, j, i + 1, 0.03, j + 1, i, 0.03, j + 1, i + 1, 0.03, j + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.grid = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35 }));
    this.grid.visible = false;
    scene.add(this.grid, this.actors);
  }

  /** Bring the scene in step with the game state: veins, the wagon's heaps, the miners, the lamps. */
  sync(s: GameState, dt: number) {
    const digging = new Map<number, number>();
    for (const w of s.workers) if (w.role === 'miner' && w.mn?.phase === 'dig' && w.mn.vein !== null) digging.set(w.mn.vein, w.mn.t / digTime(w));
    for (const [id, o] of this.veins) {
      const spent = s.mine.worked[id] !== undefined;
      o.face.visible = !spent;
      o.spent.visible = spent;
      // the face shudders at each blow
      const p = digging.get(id);
      o.face.position.z = p === undefined ? 0 : Math.sin(s.time * 14) * 0.012;
      o.face.scale.setScalar(p === undefined ? 1 : 1 - p * 0.12);
    }
    this.syncItems(s);

    const crew = s.workers.filter((w) => w.role === 'miner');
    for (const w of crew) {
      let fig = this.figures.get(w.id);
      if (!fig) {
        fig = new Miner3D();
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
    this.controls.update();
  }

  private syncItems(s: GameState) {
    const list = mineItems(s);
    for (const it of list) {
      let o = this.items.get(it.uid);
      if (!o) {
        const part = minePiece(it.kind);
        const group = new THREE.Group();
        group.add(part.group);
        let light: THREE.PointLight | undefined;
        if (it.kind === 'lantern') {
          light = new THREE.PointLight('#ffb060', 0, 11, 1.5);
          light.position.set(0.3, 1.1, 0);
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
    // the heaps show on the first piece of their kind; the others stand bare
    const first = (k: MineKind) => list.find((i) => i.kind === k)?.uid;
    for (const [uid, o] of this.items) {
      const p = o.part as { heap?: Record<string, THREE.Mesh[]>; rubble?: Record<string, THREE.Mesh[]>; flame?: THREE.Mesh };
      const main = uid === first(o.kind);
      for (const ore of MINE_ORES) {
        const share = Math.ceil(((s.mine.cart[ore] ?? 0) / MINE.cart) * 3 * 14);
        p.heap?.[ore].forEach((m, i) => (m.visible = main && i < share));
        p.rubble?.[ore].forEach((m, i) => (m.visible = main && i < (s.mine.rubble[ore] ?? 0)));
      }
      if (o.light) {
        o.light.intensity = (4.2 + Math.sin(s.time * 9 + uid) * 0.4 + Math.sin(s.time * 23 + uid) * 0.3);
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
