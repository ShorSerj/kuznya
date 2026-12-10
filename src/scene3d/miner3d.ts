// A miner in the mine scene: the smith's figure in a grey shirt with a pickaxe, a hammer and the load he carries.

import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { MINE } from '../game/data';
import { VEIN_BY_ID, centreOf, standOf, type MineOre } from '../game/mineMap';
import { minerActivity, minerOf, mineBedOf, mineItems, type GameState, type Worker } from '../game/state';
import { loadChunk } from './mineModels';
import { box, mat } from './models';
import { PAL, SHIRT_MINER } from './palette';
import { smithModel, type SmithRig } from './room';

export class Miner3D {
  readonly rig: SmithRig;
  private pick = new THREE.Group();
  private hammer = new THREE.Group();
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
    this.rig = smithModel(SHIRT_MINER, false);
    const { root, body, armR, hammer, ring } = this.rig;
    body.scale.setScalar(1.25);
    hammer.visible = false;
    ring.visible = false;
    // a pickaxe: a haft and a head lying in the swing plane (along local Z), so a tip meets the vein, not the flat side
    this.pick.add(box(0.05, 0.62, 0.05, mat(PAL.wood), 0, -0.1), box(0.07, 0.06, 0.5, mat(PAL.metalMid, 0.45, 0.75), 0, 0.46));
    this.pick.position.set(0, -0.4, 0.06);
    this.pick.rotation.x = Math.PI / 2;
    armR.add(this.pick);
    // a stone-breaker's hammer
    this.hammer.add(box(0.05, 0.5, 0.05, mat(PAL.wood), 0, -0.05), box(0.22, 0.14, 0.14, mat(PAL.metalMid, 0.45, 0.75), 0, 0.42));
    this.hammer.position.set(0, -0.4, 0.06);
    this.hammer.rotation.x = Math.PI / 2;
    this.hammer.visible = false;
    armR.add(this.hammer);
    // a small lamp on the belt, lit
    body.add(box(0.12, 0.14, 0.1, mat('#ffb050', 0.5, 0, '#ff8a20'), 0.24, 0.45, 0.12));
    this.bundle.position.set(0, 0.62, 0.22);
    body.add(this.bundle);
    const el = document.createElement('div');
    el.className = 'label3d smith';
    el.appendChild(this.nameEl);
    this.label = new CSS2DObject(el);
    this.label.position.set(0, 1.9, 0);
    root.add(this.label);
  }

  private syncCarry(carry: string | null, ore: string | null) {
    const key = `${carry}:${ore}`;
    if (key === this.carryKey) return;
    this.carryKey = key;
    for (const c of [...this.bundle.children]) this.bundle.remove(c);
    if (!carry || !ore) return;
    const n = carry === 'rock' ? 1 : 3;
    for (let i = 0; i < n; i++) {
      const c = loadChunk(ore as MineOre);
      c.scale.setScalar(carry === 'rock' ? 1.9 : 1);
      c.position.set((i - (n - 1) / 2) * 0.2, 0, 0.02);
      this.bundle.add(c);
    }
  }

  update(w: Worker, s: GameState, dt: number) {
    const { root, body, legL, legR, armL, armR } = this.rig;
    const m = minerOf(w);
    const bed = mineBedOf(s, w);
    const stand = bed && standOf(bed);
    const sleeping = !!bed && w.state === 'resting' && m.phase === 'toBed' && Math.hypot(m.x - stand!.x, m.y - stand!.y) < 0.05;
    root.position.set(m.x, 0, m.y);
    this.nameEl.textContent = w.name;
    this.label.element.title = minerActivity(s, w);
    const dx = m.x - this.lastX;
    const dy = m.y - this.lastY;
    const moved = Math.abs(dx) + Math.abs(dy) > 1e-4;
    this.lastX = m.x;
    this.lastY = m.y;

    let want = this.heading;
    if (moved) want = Math.atan2(dx, dy);
    else if (m.phase === 'dig' && m.vein !== null) want = Math.atan2(VEIN_BY_ID[m.vein].x - m.x, VEIN_BY_ID[m.vein].y - m.y);
    else if ((m.phase === 'crush') && m.at !== undefined) {
      const it = mineItems(s).find((i) => i.uid === m.at);
      if (it) want = Math.atan2(centreOf(it).x - m.x, centreOf(it).y - m.y);
    }
    this.heading += Math.atan2(Math.sin(want - this.heading), Math.cos(want - this.heading)) * Math.min(1, dt * 10);
    root.rotation.y = this.heading;

    this.pick.visible = m.phase !== 'crush';
    this.hammer.visible = m.phase === 'crush';
    this.syncCarry(m.carry, m.ore);

    if (sleeping && !moved) {
      const c = centreOf(bed!);
      const yaw = (bed!.rot * Math.PI) / 2;
      root.position.set(c.x + 0.75 * Math.sin(yaw), 0.14, c.y + 0.75 * Math.cos(yaw));
      root.rotation.y = yaw;
      body.rotation.x = -Math.PI / 2;
      legL.rotation.x = legR.rotation.x = 0;
      armL.rotation.x = armR.rotation.x = 0;
      body.position.y = 0;
      this.pick.visible = false;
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
    if ((m.phase === 'dig' || m.phase === 'crush') && !moved) {
      this.swingT += dt;
      const k = (Math.sin((this.swingT * Math.PI * 2) / MINE.hit) + 1) / 2;
      armR.rotation.x = -0.9 - k * 1.5;
      armL.rotation.x = -0.9 - k * 0.9;
    } else if (m.carry) {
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
