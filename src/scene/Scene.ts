// Top-down workshop scene in PixiJS. Draws the room, stations and workers,
// and drives the simulation from Pixi's ticker.

import { Application, Container, Graphics, Text } from 'pixi.js';
import { GRID_H, GRID_W, RECIPE_BY_ID, STATION_POS, type StationId } from '../game/data';
import { stepTime, tick, type Worker } from '../game/state';
import { getState } from '../game/store';

export const TILE = 56;

const C = {
  floorA: 0x4a3d30,
  floorB: 0x4e4134,
  wall: 0x2a231d,
  wallEdge: 0x3b3129,
  stone: 0x5d5650,
  iron: 0x3c3f44,
  wood: 0x6b4a2b,
  ember: 0xff8a3d,
  text: 0xe8dcc8,
  player: 0xb5652c,
  hired: 0x7d8a52,
  skin: 0xd9b38c,
};

const LABELS: Record<StationId, string> = {
  forge: 'Горн',
  anvil: 'Наковальня',
  workbench: 'Верстак',
  storage: 'Склад',
};

export async function createScene(host: HTMLElement) {
  const app = new Application();
  await app.init({
    width: GRID_W * TILE,
    height: GRID_H * TILE,
    background: C.wall,
    antialias: true,
    resolution: window.devicePixelRatio || 1,
    autoDensity: true,
  });
  host.appendChild(app.canvas);

  app.stage.addChild(drawRoom());
  const glow = new Graphics();
  app.stage.addChild(glow);
  for (const id of Object.keys(STATION_POS) as StationId[]) app.stage.addChild(drawStation(id));

  const workerLayer = new Container();
  app.stage.addChild(workerLayer);
  const sprites = new Map<number, WorkerSprite>();

  app.ticker.add((t) => {
    const s = getState();
    tick(s, Math.min(t.deltaMS / 1000, 0.1));

    // forge glow: brighter while someone works the forge
    const forgeBusy = s.workers.some((w) => w.state === 'working' && currentStation(w) === 'forge');
    const p = STATION_POS.forge;
    const pulse = 0.5 + 0.5 * Math.sin(s.time * 4);
    glow.clear();
    const base = forgeBusy ? 0.05 + 0.02 * pulse : 0.02;
    for (const r of [2.4, 1.7, 1.1]) {
      glow.circle((p.x + 0.5) * TILE, (p.y + 0.5) * TILE, TILE * r * (forgeBusy ? 1 : 0.75));
      glow.fill({ color: C.ember, alpha: base });
    }

    for (const w of s.workers) {
      let sp = sprites.get(w.id);
      if (!sp) {
        sp = new WorkerSprite(w);
        sprites.set(w.id, sp);
        workerLayer.addChild(sp.root);
      }
      sp.update(w, s.time);
    }
    for (const [id, sp] of sprites) {
      if (!s.workers.some((w) => w.id === id)) {
        sp.root.destroy({ children: true });
        sprites.delete(id);
      }
    }
  });

  return () => app.destroy(true, { children: true });
}

function currentStation(w: Worker): StationId | null {
  const job = w.jobId === null ? undefined : getState().jobs.find((j) => j.id === w.jobId);
  if (!job) return null;
  return RECIPE_BY_ID[job.recipeId].steps[job.stepIndex]?.station ?? null;
}

/** Cheap deterministic noise so the floor looks worn, not tiled. */
function noise(x: number, y: number) {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

function drawRoom() {
  const g = new Graphics();
  for (let y = 1; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      g.rect(x * TILE, y * TILE, TILE, TILE).fill(noise(x, y) > 0.5 ? C.floorA : C.floorB);
      if (noise(y, x) > 0.8) {
        g.circle(x * TILE + noise(x + 1, y) * TILE, y * TILE + noise(x, y + 1) * TILE, 3).fill({
          color: 0x2a231d,
          alpha: 0.35,
        });
      }
    }
  }
  // back wall with planks
  g.rect(0, 0, GRID_W * TILE, TILE).fill(C.wall);
  for (let x = 0; x < GRID_W; x++) g.rect(x * TILE + 2, 6, TILE - 4, TILE - 14).fill(C.wallEdge);
  g.rect(0, TILE - 6, GRID_W * TILE, 6).fill(0x1d1814);
  return g;
}

function drawStation(id: StationId) {
  const c = new Container();
  const p = STATION_POS[id];
  c.position.set(p.x * TILE, p.y * TILE);
  const g = new Graphics();
  if (id === 'forge') {
    g.roundRect(-8, -8, TILE + 16, TILE + 8, 8).fill(C.stone);
    g.roundRect(6, 6, TILE - 12, TILE - 20, 6).fill(0x1d1814);
    g.ellipse(TILE / 2, TILE / 2 - 4, 16, 9).fill(C.ember);
    g.ellipse(TILE / 2, TILE / 2 - 4, 8, 4).fill(0xffd08a);
  } else if (id === 'anvil') {
    g.rect(18, 30, 20, 20).fill(C.wood);
    g.roundRect(6, 14, 44, 16, 4).fill(C.iron);
    g.poly([6, 14, -6, 20, 6, 26]).fill(C.iron);
  } else if (id === 'workbench') {
    g.roundRect(-20, 8, TILE + 40, 34, 4).fill(C.wood);
    g.rect(-14, 14, 20, 4).fill(0x8a8f95);
    g.rect(30, 20, 26, 6).fill(0x4d3520);
  } else {
    for (const [dx, dy] of [
      [-10, 6],
      [22, 6],
      [6, 26],
    ]) {
      g.rect(dx, dy, 30, 26).fill(C.wood).stroke({ color: 0x3d2a17, width: 2 });
      g.moveTo(dx, dy).lineTo(dx + 30, dy + 26).stroke({ color: 0x3d2a17, width: 2 });
    }
  }
  c.addChild(g);
  const label = new Text({
    text: LABELS[id],
    style: { fontFamily: 'system-ui, sans-serif', fontSize: 12, fill: C.text },
  });
  label.anchor.set(0.5, 1);
  label.position.set(TILE / 2, -10);
  label.alpha = 0.8;
  c.addChild(label);
  return c;
}

class WorkerSprite {
  root = new Container();
  private body = new Graphics();
  private bar = new Graphics();
  private name: Text;

  constructor(w: Worker) {
    const color = w.isPlayer ? C.player : C.hired;
    this.body.ellipse(0, 10, 13, 6).fill({ color: 0x000000, alpha: 0.25 });
    this.body.circle(0, 0, 13).fill(color);
    this.body.circle(0, -6, 7).fill(C.skin);
    this.root.addChild(this.body);
    this.root.addChild(this.bar);
    this.name = new Text({
      text: w.name,
      style: { fontFamily: 'system-ui, sans-serif', fontSize: 11, fill: C.text },
    });
    this.name.anchor.set(0.5, 1);
    this.name.position.set(0, -30);
    this.root.addChild(this.name);
  }

  update(w: Worker, time: number) {
    const bob = w.state === 'walking' ? Math.sin(time * 14) * 2 : 0;
    this.root.position.set((w.x + 0.5) * TILE, (w.y + 0.5) * TILE + bob);
    this.name.text = w.state === 'minigame' ? `${w.name} — ваш ход!` : w.name;

    this.bar.clear();
    const s = getState();
    const job = w.jobId === null ? undefined : s.jobs.find((j) => j.id === w.jobId);
    if (job && w.state === 'working') {
      const r = RECIPE_BY_ID[job.recipeId];
      const f = Math.min(1, job.progress / stepTime(s, r, job.stepIndex));
      this.bar.rect(-18, -26, 36, 4).fill(0x1d1814);
      this.bar.rect(-18, -26, 36 * f, 4).fill(C.ember);
    }
  }
}
