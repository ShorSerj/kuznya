// One smith in the 3D scene: walking, turning, hammering, what he carries,
// and a floating label with his name, state and step progress.

import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { RECIPE_BY_ID } from '../game/data';
import { carrying, coolingOnAir, footprint, jobStation, queueOf, stepTime, type GameState, type Station, type Worker } from '../game/state';
import { box, itemColor, mat } from './models';
import { smithModel, type SmithRig } from './room';
import { SEAT_Y, SEAT_Z } from './restModels';

/** The station a smith has booked for his current step. */
export function stationOf(s: GameState, w: Worker): Station | undefined {
  const job = w.jobId === null ? undefined : s.jobs.find((j) => j.id === w.jobId);
  if (!job || job.stationUid === null) return undefined;
  return s.stations.find((st) => st.uid === job.stationUid);
}

/** Which way a seat faces (towards its work tiles) for each rot: 0 below (+z), 1 left, 2 above, 3 right. */
const SEAT_DIR = [
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 0, y: -1 },
  { x: 1, y: 0 },
];

/** Shortest signed turn from angle a to b. */
const angleTo = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export class Smith3D {
  readonly rig: SmithRig;
  private label: CSS2DObject;
  private nameEl = document.createElement('div');
  private barEl = document.createElement('div');
  private fillEl = document.createElement('div');
  private walkT = 0;
  private swingT = 0;
  private lastX = NaN;
  private lastY = NaN;
  private heading = Math.PI;
  private loadKey = '';

  constructor(readonly id: number, shirt: string, helper = false) {
    this.rig = smithModel(shirt, helper);
    this.rig.root.userData.smithId = id;
    this.rig.body.scale.setScalar(1.25);
    const el = document.createElement('div');
    el.className = 'label3d smith';
    this.barEl.className = 'bar3d';
    this.barEl.appendChild(this.fillEl);
    el.append(this.nameEl, this.barEl);
    this.label = new CSS2DObject(el);
    this.label.position.set(0, 1.7, 0);
    this.rig.root.add(this.label);
  }

  /** Returns true on the frame a hammer blow lands. */
  update(w: Worker, s: GameState, dt: number, selected: boolean) {
    const { root, body, legL, legR, armL, armR, hammer, ring } = this.rig;
    root.position.set(w.x + 0.5, 0, w.y + 0.5);
    ring.visible = selected;
    const queued = queueOf(s, w.id).length;
    this.nameEl.textContent =
      w.state === 'minigame'
        ? `${w.name} — ваш ход!`
        : w.state === 'waiting'
          ? `${w.name} · ждёт место`
          : queued > 0 ? `${w.name} · ${queued}` : w.name;
    this.label.element.classList.toggle('selected', selected);

    const dx = w.x - this.lastX;
    const dy = w.y - this.lastY;
    const moved = Math.abs(dx) + Math.abs(dy) > 1e-4;
    this.lastX = w.x;
    this.lastY = w.y;

    // sitting: he stands in the gap in front of the seat; move him back onto it, facing out
    const seat = !moved && w.state === 'resting' && w.seat ? s.stations.find((x) => x.uid === w.seat!.uid) : undefined;
    const out = seat ? SEAT_DIR[seat.rot ?? 0] : null;
    if (out) root.position.set(w.x + 0.5 + out.x * SEAT_Z, 0, w.y + 0.5 + out.y * SEAT_Z);

    // face where he walks, or the station he works at
    const st = stationOf(s, w);
    let want = this.heading;
    if (moved) want = Math.atan2(dx, dy);
    else if (out) want = Math.atan2(out.x, out.y);
    else if (st && (w.state === 'working' || w.state === 'minigame')) {
      const c = stationCentre(st);
      want = Math.atan2(c.x - root.position.x, c.z - root.position.z);
    }
    this.heading += angleTo(this.heading, want) * Math.min(1, dt * 10);
    root.rotation.y = this.heading;

    const held = carrying(s, w);
    if (moved) {
      this.walkT += dt;
      const k = Math.sin(this.walkT * 11);
      legL.rotation.x = k * 0.6;
      legR.rotation.x = -k * 0.6;
      body.position.y = Math.abs(Math.cos(this.walkT * 11)) * 0.04;
    } else if (out) {
      // thighs on the seat, hips down to its height (the body is scaled 1.25, hips at 0.45)
      this.walkT = 0;
      legL.rotation.x = legR.rotation.x = -1.4;
      body.position.y = SEAT_Y - 0.45 * 1.25 + 0.06;
    } else {
      this.walkT = 0;
      legL.rotation.x = legR.rotation.x = 0;
      body.position.y = 0;
    }

    const forging = st?.kind === 'anvil' && (w.state === 'minigame' || (w.state === 'working' && !coolingOnAir(s, w)));
    hammer.visible = forging;
    let landed = false;
    if (forging && w.state === 'working') {
      const prev = Math.sin(this.swingT * 9);
      this.swingT += dt;
      const now = Math.sin(this.swingT * 9);
      armR.rotation.x = -1.0 - (1 - (now + 1) / 2) * 1.6;
      landed = prev < 0.95 && now >= 0.95;
      armL.rotation.x = -0.9;
    } else if (forging) {
      armR.rotation.x = -2.2; // raised, waiting for the player's strike
      armL.rotation.x = -0.9;
    } else if (held.length) {
      armL.rotation.x = armR.rotation.x = -1.2;
    } else if (w.state === 'working') {
      // work at a forge or bench: hands busy in front, slight motion
      const k = Math.sin(s.time * 6);
      armL.rotation.x = -1.0 + k * 0.15;
      armR.rotation.x = -1.0 - k * 0.15;
    } else if (moved) {
      const k = Math.sin(this.walkT * 11);
      armL.rotation.x = -k * 0.5;
      armR.rotation.x = k * 0.5;
    } else if (out) {
      armL.rotation.x = armR.rotation.x = -0.5; // hands on his knees
    } else {
      armL.rotation.x = armR.rotation.x = 0;
    }

    this.syncLoad(held);

    const job = w.jobId === null ? undefined : s.jobs.find((j) => j.id === w.jobId);
    const r = job && RECIPE_BY_ID[job.recipeId];
    if (job && r && w.state === 'working' && job.stepIndex < r.steps.length) {
      this.barEl.style.visibility = 'visible';
      this.fillEl.style.width = `${Math.min(1, job.progress / stepTime(s, r, job.stepIndex, w, jobStation(s, job))) * 100}%`;
    } else {
      this.barEl.style.visibility = 'hidden';
    }
    return landed;
  }

  /** One small bundle per material in his arms; a glowing piece between forge and anvil. */
  private syncLoad(held: { item: string; n: number }[]) {
    const key = JSON.stringify(held);
    if (key === this.loadKey) return;
    this.loadKey = key;
    const load = this.rig.load;
    for (const c of [...load.children]) {
      load.remove(c);
      (c as THREE.Mesh).geometry?.dispose();
    }
    held.forEach((c, i) => {
      const hot = c.n === 0;
      const m = hot ? mat('#ff8a3d', 0.6, 0, '#ff6a20') : mat(itemColor(c.item as never), 0.8);
      load.add(box(0.24, 0.1, 0.16, m, 0, i * 0.11));
    });
  }

  dispose() {
    this.label.element.remove();
    this.rig.root.removeFromParent();
  }
}

/** Centre of a station's footprint on the floor, in world units (1 tile = 1). */
export function stationCentre(st: Station) {
  const f = footprint(st.kind, st.rot, st.item);
  return new THREE.Vector3(st.x + f.w / 2, 0, st.y + f.h / 2);
}
