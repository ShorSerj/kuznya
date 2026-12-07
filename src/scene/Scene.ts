// Top-down workshop scene in PixiJS: pixel-art room, stations and smiths,
// warm forge lighting, sparks and smoke. Also drives the simulation.

import { Application, Container, Graphics, Rectangle, Sprite, Text, type Texture } from 'pixi.js';
import { GRID_H, GRID_W, RECIPE_BY_ID, STATION_POS, type StationId } from '../game/data';
import { playStrike, setForgeLevel } from '../audio/sound';
import { count, queueOf, stepTime, tick, type GameState, type Worker } from '../game/state';
import { getSelected, getState, select } from '../game/store';
import {
  anvilArt,
  floorArt,
  forgeArt,
  hammerArt,
  smithArt,
  storageArt,
  workbenchArt,
  type StockView,
} from './art';
import { Particles, onStrike } from './fx';
import { PX, lightTexture } from './pixel';

export const TILE = 16 * PX;

const SHIRT_PLAYER = '#9c4a24';
const SHIRT_HIRED = '#5f6b3a';

const LABELS: Record<StationId, string> = {
  forge: 'Горн',
  anvil: 'Наковальня',
  workbench: 'Верстак',
  storage: 'Склад',
};

const labelStyle = (size: number) => ({
  fontFamily: 'system-ui, sans-serif',
  fontSize: size,
  fill: 0xe8dcc8,
  stroke: { color: 0x120d0a, width: 3 },
});

/** Bottom-centre of a station, in screen pixels. */
function stationBase(id: StationId) {
  const p = STATION_POS[id];
  return { x: (p.x + 0.5) * TILE, y: (p.y + 1) * TILE };
}

function scaled(tex: Texture) {
  const s = new Sprite(tex);
  s.scale.set(PX);
  return s;
}

export async function createScene(host: HTMLElement) {
  const app = new Application();
  await app.init({
    width: GRID_W * TILE,
    height: GRID_H * TILE,
    background: 0x120d0a,
    resolution: window.devicePixelRatio || 1,
    autoDensity: true,
    roundPixels: true,
  });
  host.appendChild(app.canvas);

  const world = new Container();
  const stations = new Container();
  const actors = new Container();
  const darkness = new Graphics()
    .rect(0, 0, GRID_W * TILE, GRID_H * TILE)
    .fill({ color: 0x0b0705, alpha: 0.3 });
  const lights = new Container();
  const fx = new Particles();
  const labels = new Container();
  app.stage.addChild(world, stations, actors, darkness, lights, fx.layer, labels);

  world.addChild(scaled(floorArt(GRID_W, GRID_H, STATION_POS.forge)));

  // stations, anchored at their base
  const placed: Partial<Record<StationId, Sprite>> = {};
  const place = (id: StationId, tex: Texture) => {
    placed[id]?.destroy();
    const s = scaled(tex);
    s.anchor.set(0.5, 1);
    const b = stationBase(id);
    s.position.set(b.x, b.y);
    stations.addChild(s);
    placed[id] = s;
    return s;
  };
  let hasBellows = getState().upgrades.includes('bellows');
  place('forge', forgeArt(hasBellows));
  place('anvil', anvilArt());
  place('workbench', workbenchArt());
  let stockKey = '';
  for (const id of Object.keys(STATION_POS) as StationId[]) {
    const t = new Text({ text: LABELS[id], style: labelStyle(11) });
    t.anchor.set(0.5, 1);
    const b = stationBase(id);
    t.position.set(b.x, b.y - (id === 'forge' ? 92 : id === 'storage' ? 106 : 70));
    t.alpha = 0.75;
    labels.addChild(t);
  }

  // lights: additive glows over a dim room
  const glowTex = lightTexture();
  const light = (x: number, y: number, size: number, tint: number) => {
    const s = new Sprite(glowTex);
    s.anchor.set(0.5);
    s.position.set(x, y);
    s.width = s.height = size;
    s.tint = tint;
    s.blendMode = 'add';
    lights.addChild(s);
    return s;
  };
  const forgeBase = stationBase('forge');
  const forgeLight = light(forgeBase.x, forgeBase.y - 30, TILE * 6, 0xff7a2e);
  const forgeCore = light(forgeBase.x, forgeBase.y - 28, TILE * 1.6, 0xffb35c);
  const anvilBase = stationBase('anvil');
  const anvilLight = light(anvilBase.x, anvilBase.y - 20, TILE * 2.4, 0xff8a3d);
  light(GRID_W * TILE * 0.45 + 7 * PX, TILE * 1.6, TILE * 3.2, 0x6f8494).alpha = 0.18;

  const sprites = new Map<number, SmithSprite>();
  const hammerTex = hammerArt();
  const frames = {
    player: [0, 1, 2].map((f) => smithArt(SHIRT_PLAYER, f as 0 | 1 | 2)),
    hired: [0, 1, 2].map((f) => smithArt(SHIRT_HIRED, f as 0 | 1 | 2)),
  };

  const strikeAt = () => ({ x: anvilBase.x - 4, y: anvilBase.y - 46 });
  const offStrike = onStrike((q) => {
    const p = strikeAt();
    const n = q === 'perfect' ? 26 : q === 'good' ? 16 : q === 'crack' ? 4 : 8;
    fx.sparks(p.x, p.y, n, q === 'perfect' ? 1.3 : 1);
  });

  let smokeT = 0;
  app.ticker.add((t) => {
    const dt = Math.min(t.deltaMS / 1000, 0.1);
    const s = getState();
    tick(s, dt);

    if (s.upgrades.includes('bellows') !== hasBellows) {
      hasBellows = !hasBellows;
      place('forge', forgeArt(hasBellows));
    }
    const stock = stockOf(s);
    const key = JSON.stringify(stock);
    if (key !== stockKey) {
      stockKey = key;
      const old = placed.storage?.texture;
      place('storage', storageArt(stock));
      old?.destroy(true);
    }

    const busy = (st: StationId) =>
      s.workers.some(
        (w) => (w.state === 'working' || w.state === 'minigame') && stationOf(s, w) === st,
      );
    const forgeBusy = busy('forge');
    const anvilBusy = busy('anvil');
    const flicker = 0.85 + 0.1 * Math.sin(s.time * 7.3) + 0.05 * Math.sin(s.time * 17.1);
    forgeLight.alpha = (forgeBusy ? 0.42 : 0.24) * flicker;
    forgeCore.alpha = (forgeBusy ? 0.6 : 0.35) * flicker;
    anvilLight.alpha = anvilBusy ? 0.28 * flicker : 0;
    setForgeLevel(forgeBusy ? 1 : 0);

    smokeT -= dt;
    if (smokeT <= 0) {
      smokeT = forgeBusy ? 0.18 : 0.5;
      fx.smoke(forgeBase.x + 2, forgeBase.y - 30 * PX);
    }

    for (const w of s.workers) {
      let sp = sprites.get(w.id);
      if (!sp) {
        sp = new SmithSprite(w, w.isPlayer ? frames.player : frames.hired, hammerTex);
        const id = w.id;
        sp.root.on('pointertap', () => select(id));
        sprites.set(w.id, sp);
        actors.addChild(sp.root);
      }
      if (sp.update(w, s, dt, getSelected() === w.id)) {
        const p = strikeAt();
        fx.sparks(p.x, p.y, 10);
        playStrike('good', w.isPlayer ? 0.5 : 0.3);
      }
    }
    for (const [id, sp] of sprites) {
      if (!s.workers.some((w) => w.id === id)) {
        sp.root.destroy({ children: true });
        sprites.delete(id);
      }
    }
    // draw lower smiths in front
    actors.children.sort((a, b) => a.y - b.y);
    fx.update(dt);
  });

  return () => {
    offStrike();
    app.destroy(true, { children: true });
  };
}

function stockOf(s: GameState): StockView {
  return {
    ore: count(s, 'copper_ore'),
    coal: count(s, 'coal'),
    wood: count(s, 'wood'),
    ingots: count(s, 'copper_ingot') + count(s, 'bronze_ingot'),
  };
}

function stationOf(s: GameState, w: Worker): StationId | null {
  const job = w.jobId === null ? undefined : s.jobs.find((j) => j.id === w.jobId);
  if (!job) return null;
  return RECIPE_BY_ID[job.recipeId].steps[job.stepIndex]?.station ?? null;
}

class SmithSprite {
  root = new Container();
  private body: Sprite;
  private hammer: Sprite;
  private bar = new Graphics();
  private ring = new Graphics().ellipse(0, 0, 17, 7).stroke({ color: 0xff8a3d, width: 2, alpha: 0.9 });
  private name: Text;
  private walkT = 0;
  private swingT = 0;

  constructor(
    w: Worker,
    private frames: Texture[],
    hammerTex: Texture,
  ) {
    const shadow = new Graphics().ellipse(0, 0, 14, 5).fill({ color: 0x000000, alpha: 0.35 });
    this.body = scaled(frames[0]);
    this.body.anchor.set(0.5, 1);
    this.hammer = scaled(hammerTex);
    this.hammer.anchor.set(0.5, 0.9);
    this.hammer.position.set(14, -18);
    this.hammer.visible = false;
    this.name = new Text({ text: w.name, style: labelStyle(11) });
    this.name.anchor.set(0.5, 1);
    this.name.position.set(0, -52);
    this.ring.visible = false;
    this.root.addChild(shadow, this.ring, this.body, this.hammer, this.bar, this.name);
    // click a smith to build his personal queue
    this.root.eventMode = 'static';
    this.root.cursor = 'pointer';
    this.root.hitArea = new Rectangle(-20, -64, 40, 70);
  }

  /** Returns true on the frame a hammer blow lands. */
  update(w: Worker, s: GameState, dt: number, selected: boolean) {
    this.root.position.set((w.x + 0.5) * TILE, (w.y + 1) * TILE - 4);
    const queued = queueOf(s, w.id).length;
    this.name.text =
      w.state === 'minigame' ? `${w.name} — ваш ход!` : queued > 0 ? `${w.name} · ${queued}` : w.name;
    if (selected !== this.ring.visible) {
      this.ring.visible = selected;
      this.name.style.fill = selected ? 0xff8a3d : 0xe8dcc8;
    }

    if (w.state === 'walking') {
      this.walkT += dt;
      this.body.texture = this.frames[1 + (Math.floor(this.walkT * 8) % 2)];
    } else {
      this.walkT = 0;
      this.body.texture = this.frames[0];
    }

    const job = w.jobId === null ? undefined : s.jobs.find((j) => j.id === w.jobId);
    const station = stationOf(s, w);
    const forging = w.state === 'working' && station === 'anvil';
    this.hammer.visible = forging || (w.state === 'minigame' && station === 'anvil');
    let landed = false;
    if (forging) {
      const prev = Math.sin(this.swingT * 9);
      this.swingT += dt;
      const now = Math.sin(this.swingT * 9);
      this.hammer.rotation = -0.9 + (now + 1) * 0.75;
      landed = prev < 0.95 && now >= 0.95;
    } else {
      this.hammer.rotation = -0.4;
    }

    this.bar.clear();
    if (job && w.state === 'working') {
      const r = RECIPE_BY_ID[job.recipeId];
      const f = Math.min(1, job.progress / stepTime(s, r, job.stepIndex));
      this.bar.rect(-18, -50, 36, 4).fill(0x120d0a);
      this.bar.rect(-17, -49, 34 * f, 2).fill(0xff8a3d);
    }
    return landed;
  }
}
