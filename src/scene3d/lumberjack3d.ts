// A woodcutter in the forest scene: the smith's figure in a flannel shirt with an axe, a saw and what he carries.

import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { FOREST } from '../game/data';
import { TREE_BY_ID, centreOf, standOf } from '../game/forestMap';
import { bedOf, itemsOf, lumberOf, lumberActivity, type GameState, type Worker } from '../game/state';
import { axeModel } from './forestModels';
import { box, cyl, mat } from './models';
import { PAL, SHIRT_LUMBER } from './palette';
import { smithModel, type SmithRig } from './room';

/** A woodcutter: the smith's figure in a flannel shirt with an axe, a saw and what he carries. */
export class Lumberjack3D {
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
    const bed = bedOf(s, w);
    const stand = bed && standOf(bed);
    const sleeping = !!bed && w.state === 'resting' && l.phase === 'toBed' && Math.hypot(l.x - stand!.x, l.y - stand!.y) < 0.05;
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
    else if ((l.phase === 'saw' || l.phase === 'split') && l.at !== undefined) {
      const it = itemsOf(s).find((i) => i.uid === l.at);
      if (it) want = Math.atan2(centreOf(it).x - l.x, centreOf(it).y - l.y);
    }
    this.heading += Math.atan2(Math.sin(want - this.heading), Math.cos(want - this.heading)) * Math.min(1, dt * 10);
    root.rotation.y = this.heading;

    this.axe.visible = l.phase !== 'saw';
    this.saw.visible = l.phase === 'saw';
    this.syncCarry(l.carry);

    if (sleeping && !moved) {
      // lying on the bedroll, head to the pillow end
      const c = centreOf(bed!);
      const yaw = (bed!.rot * Math.PI) / 2;
      root.position.set(c.x + 0.75 * Math.sin(yaw), 0.14, c.y + 0.75 * Math.cos(yaw));
      root.rotation.y = yaw;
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

