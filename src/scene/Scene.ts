// Top-down workshop scene in PixiJS: pixel-art room, stations and smiths,
// warm forge lighting, sparks and smoke. Also drives the simulation.

import {
  Application,
  Container,
  Graphics,
  Rectangle,
  Sprite,
  Text,
  type FederatedPointerEvent,
  type Texture,
} from 'pixi.js';
import { BIN_CAP, CHEST_CAP, GRID_H, GRID_W, RECIPE_BY_ID, STATION_DEFS, type ItemId, type StationKind } from '../game/data';
import { playStrike, setForgeLevel } from '../audio/sound';
import {
  binStock,
  build,
  chestCount,
  canPlace,
  carrying,
  coolingOnAir,
  count,
  footprint,
  moveStation,
  queueOf,
  stationAt,
  stationBusy,
  stepTime,
  type GameState,
  type Rot,
  type Station,
  type Worker,
} from '../game/state';
import { act, advance, getMode, getSelected, getState, isPaused, openStore, opensWindow, select, setMode } from '../game/store';
import {
  anvilArt,
  binArt,
  floorArt,
  forgeArt,
  hammerArt,
  smithArt,
  storageArt,
  workbenchArt,
  draftingArt,
  barrelArt,
  type StockView,
} from './art';
import { Particles, onStrike } from './fx';
import { PX, lightTexture } from './pixel';
import { chestArt, countTag, ingotPalletArt, woodRackArt } from './storeArt';

export const TILE = 16 * PX;

const SHIRT_PLAYER = '#9c4a24';
const SHIRT_HIRED = '#5f6b3a';

const labelStyle = (size: number) => ({
  fontFamily: 'system-ui, sans-serif',
  fontSize: size,
  fill: 0xe8dcc8,
  stroke: { color: 0x120d0a, width: 3 },
});

/** Centre of the work-side edge of a station at (x, y), in screen pixels; its sprite stands on it. */
function baseAt(kind: StationKind, x: number, y: number, rot: Rot = 0) {
  const half = STATION_DEFS[kind].w / 2;
  if (rot === 0) return { x: (x + half) * TILE, y: (y + 1) * TILE };
  if (rot === 2) return { x: (x + half) * TILE, y: y * TILE };
  if (rot === 1) return { x: x * TILE, y: (y + half) * TILE };
  return { x: (x + 1) * TILE, y: (y + half) * TILE };
}
const stationBase = (st: Station) => baseAt(st.kind, st.x, st.y, st.rot);

/** Chest picture: 0 empty (lid shut), 1 holds goods (lid ajar), 2 full. */
const chestFill = (st: Station): 0 | 1 | 2 => {
  const n = chestCount(st);
  return n === 0 ? 0 : n >= CHEST_CAP ? 2 : 1;
};

/** An offset drawn for an unturned station (y up = towards its back), turned with it. */
function turn(rot: Rot = 0, dx: number, dy: number) {
  let x = dx;
  let y = dy;
  for (let i = 0; i < rot; i++) [x, y] = [-y, x];
  return { x, y };
}
/** A point near a station's sprite, given as an offset for the unturned one. */
function onStation(st: Station, dx: number, dy: number) {
  const b = stationBase(st);
  const o = turn(st.rot, dx, dy);
  return { x: b.x + o.x, y: b.y + o.y };
}

/** Top-left tile for a station held centred under the cursor tile. */
function anchorTile(kind: StationKind, hx: number, hy: number, rot: Rot = 0) {
  const f = footprint(kind, rot);
  return { x: hx - Math.floor((f.w - 1) / 2), y: hy - Math.floor((f.h - 1) / 2) };
}

/** Which way a smith at the work tiles faces the station, by its turn. */
const FACING: [number, number][] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/** A flat white arrow in a cell of size c centred at (cx, cy), pointing along (dx, dy). */
function arrow(g: Graphics, cx: number, cy: number, dx: number, dy: number, c: number) {
  const shape: [number, number][] = [
    [0.34, 0],
    [0, -0.28],
    [0, -0.11],
    [-0.32, -0.11],
    [-0.32, 0.11],
    [0, 0.11],
    [0, 0.28],
  ];
  // rotate (u, v) so +u points along (dx, dy)
  const pts = shape.flatMap(([u, v]) => [cx + (u * dx - v * dy) * c, cy + (u * dy + v * dx) * c]);
  g.poly(pts).fill({ color: 0xffffff, alpha: 0.8 });
}

/** The tiles a smith stands on, as a rectangle in tiles. */
function workRect(kind: StationKind, x: number, y: number, rot: Rot = 0) {
  const f = footprint(kind, rot);
  if (rot === 0) return { x, y: y + 1, w: f.w, h: 1 };
  if (rot === 2) return { x, y: y - 1, w: f.w, h: 1 };
  if (rot === 1) return { x: x - 1, y, w: 1, h: f.h };
  return { x: x + 1, y, w: 1, h: f.h };
}

function scaled(tex: Texture) {
  const s = new Sprite(tex);
  s.scale.set(PX);
  return s;
}

interface StationView {
  sprite: Sprite;
  /** Count tag over a resource storage: icon and how much it holds. */
  tag?: { box: Container; text: Text };
  texKey: string;
  glow?: Sprite;
  core?: Sprite;
  smokeT: number;
}

export async function createScene(host: HTMLElement) {
  const app = new Application();
  // the canvas fills its host; the room is scaled to fit and centred in it
  await app.init({
    resizeTo: host,
    background: 0x120d0a,
    resolution: window.devicePixelRatio || 1,
    autoDensity: true,
    roundPixels: true,
  });
  host.appendChild(app.canvas);
  app.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  const world = new Container();
  const stations = new Container();
  const actors = new Container();
  const darkness = new Graphics()
    .rect(0, 0, GRID_W * TILE, GRID_H * TILE)
    .fill({ color: 0x0b0705, alpha: 0.3 });
  const lights = new Container();
  const fx = new Particles();

  const ghost = new Container();
  const ghostGrid = new Graphics();
  const ghostSprite = new Sprite();
  ghostSprite.scale.set(PX);
  ghostSprite.anchor.set(0.5, 1);
  ghostSprite.alpha = 0.6;
  ghost.addChild(ghostGrid, ghostSprite);
  const root = new Container();
  // count tags over storages sit above the lighting so they stay readable
  const tags = new Container();
  root.addChild(world, stations, actors, darkness, lights, fx.layer, tags, ghost);
  app.stage.addChild(root);
  const fit = () => {
    const { width, height } = app.screen;
    const k = Math.min(width / (GRID_W * TILE), height / (GRID_H * TILE));
    root.scale.set(k);
    root.position.set(Math.round((width - GRID_W * TILE * k) / 2), Math.round((height - GRID_H * TILE * k) / 2));
  };
  fit();
  app.renderer.on('resize', fit);
  // the host also changes size without a window resize: the workshop panel takes the right side
  const hostSize = new ResizeObserver(() => app.resize());
  hostSize.observe(host);

  // floor, redrawn when forges move (soot marks follow them)
  let floor: Sprite | null = null;
  let floorKey = '';
  const drawFloor = (s: GameState) => {
    const forges = s.stations
      .filter((st) => st.kind === 'forge')
      .map((st) => {
        const b = stationBase(st);
        return { x: b.x / TILE, y: b.y / TILE };
      });
    const key = JSON.stringify(forges);
    if (key === floorKey) return;
    floorKey = key;
    floor?.destroy({ texture: true, textureSource: true });
    floor = scaled(floorArt(GRID_W, GRID_H, forges));
    world.addChild(floor);
  };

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
  light(GRID_W * TILE * 0.45 + 7 * PX, TILE * 1.6, TILE * 3.2, 0x6f8494).alpha = 0.18;

  // station textures, shared by kind; storage pictures depend on stock
  const texCache = new Map<string, Texture>();
  const texFor = (key: string, make: () => Texture) => {
    let tex = texCache.get(key);
    if (!tex) {
      tex = make();
      texCache.set(key, tex);
    }
    return tex;
  };
  const stationTex = (s: GameState, st: Station): [string, () => Texture] => {
    switch (st.kind) {
      case 'forge': {
        const b = s.upgrades.includes('bellows');
        return [`forge:${b}`, () => forgeArt(b)];
      }
      case 'anvil':
        return ['anvil', anvilArt];
      case 'workbench':
        return ['workbench', workbenchArt];
      case 'drafting':
        return ['drafting', draftingArt];
      case 'barrel':
        return ['barrel', barrelArt];
      case 'storage': {
        const stock = stockOf(s);
        return [`storage:${JSON.stringify(stock)}`, () => storageArt(stock)];
      }
      case 'bin': {
        // ingots and logs are shown piece by piece, other materials as a heap in a crate
        const item = st.item as ItemId;
        const n = binStock(s, st);
        if (item.endsWith('_ingot')) return [`pallet:${item}:${Math.min(n, 30)}`, () => ingotPalletArt(item, n)];
        if (item === 'wood') {
          const logs = Math.ceil(Math.min(n, BIN_CAP) / 2);
          return [`rack:${logs}`, () => woodRackArt(logs)];
        }
        const fill = Math.round(Math.min(1, n / BIN_CAP) * 10) / 10;
        return [`bin:${item}:${fill}`, () => binArt(item, fill)];
      }
      case 'chest': {
        const f = chestFill(st);
        return [`chest:${f}`, () => chestArt(f)];
      }
    }
  };

  const views = new Map<number, StationView>();
  let ghostKey = '';
  const syncStations = (s: GameState, picked: number | null) => {
    const used = new Set<string>();
    for (const st of s.stations) {
      const [key, make] = stationTex(s, st);
      used.add(key);
      let v = views.get(st.uid);
      if (!v) {
        const sprite = scaled(texFor(key, make));
        sprite.anchor.set(0.5, 1);
        stations.addChild(sprite);
        // no name labels: the art says what each station is; only storages carry a count tag
        v = { sprite, texKey: key, smokeT: 0 };
        if ((st.kind === 'bin' && st.item) || st.kind === 'chest') {
          v.tag = countTag(st.kind === 'chest' ? 'chest' : st.item!);
          tags.addChild(v.tag.box);
        }
        if (st.kind === 'forge') {
          v.glow = light(0, 0, TILE * 6, 0xff7a2e);
          v.core = light(0, 0, TILE * 1.6, 0xffb35c);
        } else if (st.kind === 'anvil') {
          v.glow = light(0, 0, TILE * 2.4, 0xff8a3d);
        }
        views.set(st.uid, v);
      } else if (v.texKey !== key) {
        v.sprite.texture = texFor(key, make);
        v.texKey = key;
      }
      const b = stationBase(st);
      const rot = st.rot ?? 0;
      v.sprite.position.set(b.x, b.y);
      v.sprite.rotation = (rot * Math.PI) / 2;
      v.sprite.alpha = st.uid === picked ? 0.35 : 1;
      // turned equipment lies on the floor: keep its sort line at the bottom of its footprint
      const f = footprint(st.kind, rot);
      v.sprite.zIndex = (st.y + f.h) * TILE;
      if (v.tag) {
        // over the storage, clear of its picture; neighbours' tags do not overlap
        v.tag.box.position.set((st.x + f.w / 2) * TILE, st.y * TILE - 2 * PX);
        v.tag.text.text = String(st.kind === 'chest' ? chestCount(st) : binStock(s, st));
        v.tag.box.alpha = st.uid === picked ? 0.35 : 1;
      }
      if (st.kind === 'forge') {
        const g = onStation(st, 0, -30);
        const c = onStation(st, 0, -28);
        v.glow!.position.set(g.x, g.y);
        v.core!.position.set(c.x, c.y);
      } else if (v.glow) {
        const g = onStation(st, 0, -20);
        v.glow.position.set(g.x, g.y);
      }
    }
    for (const [uid, v] of views) {
      if (s.stations.some((st) => st.uid === uid)) continue;
      v.sprite.destroy();
      v.tag?.box.destroy({ children: true });
      v.glow?.destroy();
      v.core?.destroy();
      views.delete(uid);
    }
    for (const [key, tex] of texCache) {
      if (used.has(key) || key === ghostKey) continue;
      tex.destroy(true);
      texCache.delete(key);
    }
    stations.children.sort((a, b) => a.zIndex - b.zIndex);
  };

  // ---- building and moving equipment with the pointer ----
  let hover: { x: number; y: number } | null = null;
  app.stage.eventMode = 'static';
  app.stage.hitArea = app.screen;
  app.stage.on('pointermove', (e: FederatedPointerEvent) => {
    const p = root.toLocal(e.global);
    hover = { x: Math.floor(p.x / TILE), y: Math.floor(p.y / TILE) };
  });
  app.stage.on('pointerleave', () => {
    hover = null;
  });
  app.stage.on('rightclick', () => {
    const m = getMode();
    // first right click puts a picked station back, the second leaves the mode
    setMode(m?.type === 'move' && m.uid !== null ? { type: 'move', uid: null } : null);
  });
  app.stage.on('pointertap', (e: FederatedPointerEvent) => {
    if (e.button !== 0) return;
    const m = getMode();
    const p = root.toLocal(e.global);
    const hx = Math.floor(p.x / TILE);
    const hy = Math.floor(p.y / TILE);
    if (!m) {
      // a click on a chest or a resource storage opens its window
      const st = stationAt(getState(), hx, hy);
      if (st && opensWindow(st.kind)) openStore(st.uid);
      return;
    }
    if (m.type === 'build') {
      const a = anchorTile(m.kind, hx, hy, m.rot);
      if (act((g) => build(g, m.kind, a.x, a.y, m.item, m.rot))) setMode(null);
      return;
    }
    const s = getState();
    if (m.uid === null) {
      const st = stationAt(s, hx, hy);
      if (st && !stationBusy(s, st.uid)) setMode({ type: 'move', uid: st.uid, rot: st.rot ?? 0 });
      return;
    }
    const st = s.stations.find((x) => x.uid === m.uid);
    if (!st) return setMode({ type: 'move', uid: null });
    const a = anchorTile(st.kind, hx, hy, m.rot);
    if (act((g) => moveStation(g, st.uid, a.x, a.y, m.rot))) setMode({ type: 'move', uid: null });
  });

  const drawGhost = (s: GameState) => {
    const m = getMode();
    ghostGrid.clear();
    ghostSprite.visible = false;
    actors.interactiveChildren = m === null;
    // chests and resource storages open on a click: show it with the cursor
    app.stage.cursor = m ? 'crosshair' : hover && opensWindow(stationAt(s, hover.x, hover.y)?.kind ?? '') ? 'pointer' : 'default';
    if (!m) return;
    // white grid so tiles are easy to aim at: tiles, and each tile split in four by dashed lines
    for (let x = 0; x <= GRID_W; x++) ghostGrid.moveTo(x * TILE, TILE).lineTo(x * TILE, GRID_H * TILE);
    for (let y = 1; y <= GRID_H; y++) ghostGrid.moveTo(0, y * TILE).lineTo(GRID_W * TILE, y * TILE);
    ghostGrid.stroke({ color: 0xffffff, width: 2, alpha: 0.32 });
    const dash = TILE / 8;
    for (let x = 0; x < GRID_W; x++)
      for (let y = TILE; y < GRID_H * TILE; y += dash * 2) ghostGrid.moveTo((x + 0.5) * TILE, y).lineTo((x + 0.5) * TILE, y + dash);
    for (let y = 1; y < GRID_H; y++)
      for (let x = 0; x < GRID_W * TILE; x += dash * 2) ghostGrid.moveTo(x, (y + 0.5) * TILE).lineTo(x + dash, (y + 0.5) * TILE);
    ghostGrid.stroke({ color: 0xffffff, width: 1, alpha: 0.2 });
    if (!hover) return;

    let kind: StationKind | null = null;
    let tex: Texture | null = null;
    let ignore: number | undefined;
    if (m.type === 'build') {
      kind = m.kind;
      const fake: Station = { uid: 0, kind: m.kind, x: 0, y: 0, item: m.item };
      const [key, make] = stationTex(s, fake);
      ghostKey = key;
      tex = texFor(key, make);
    } else if (m.uid !== null) {
      const st = s.stations.find((x) => x.uid === m.uid);
      if (st) {
        kind = st.kind;
        ignore = st.uid;
        tex = views.get(st.uid)?.sprite.texture ?? null;
      }
    } else {
      // nothing picked up: outline the station under the cursor
      const st = stationAt(s, hover.x, hover.y);
      if (st) {
        const busy = stationBusy(s, st.uid);
        const f = footprint(st.kind, st.rot);
        ghostGrid
          .rect(st.x * TILE, st.y * TILE, f.w * TILE, f.h * TILE)
          .stroke({ color: busy ? 0xd0632b : 0xff8a3d, width: 2, alpha: 0.9 });
      }
      return;
    }
    if (!kind) return;
    const rot = m.rot ?? 0;
    const a = anchorTile(kind, hover.x, hover.y, rot);
    const f = footprint(kind, rot);
    const ok = canPlace(s, kind, a.x, a.y, ignore, rot);
    const color = ok ? 0x6cc04a : 0xd0632b;
    ghostGrid.rect(a.x * TILE, a.y * TILE, f.w * TILE, f.h * TILE).fill({ color, alpha: 0.35 });
    const wr = workRect(kind, a.x, a.y, rot);
    ghostGrid.rect(wr.x * TILE, wr.y * TILE, wr.w * TILE, wr.h * TILE).fill({ color, alpha: 0.35 });
    // arrows on the tiles the smith works from, pointing the way he faces the station
    const [dx, dy] = FACING[rot];
    for (let i = 0; i < wr.w * 2; i++)
      for (let j = 0; j < wr.h * 2; j++) arrow(ghostGrid, (wr.x + (i + 0.5) / 2) * TILE, (wr.y + (j + 0.5) / 2) * TILE, dx, dy, TILE / 2);
    if (tex) {
      const b = baseAt(kind, a.x, a.y, rot);
      ghostSprite.texture = tex;
      ghostSprite.position.set(b.x, b.y);
      ghostSprite.rotation = (rot * Math.PI) / 2;
      ghostSprite.tint = ok ? 0xffffff : 0xff8070;
      ghostSprite.visible = true;
    }
  };

  const sprites = new Map<number, SmithSprite>();
  const hammerTex = hammerArt();
  const frames = {
    player: [0, 1, 2].map((f) => smithArt(SHIRT_PLAYER, f as 0 | 1 | 2)),
    hired: [0, 1, 2].map((f) => smithArt(SHIRT_HIRED, f as 0 | 1 | 2)),
  };

  /** Where sparks fly when a smith strikes at his anvil. */
  const strikeAt = (st: Station) => onStation(st, -4, -46);
  const offStrike = onStrike((q) => {
    const s = getState();
    const w = s.workers.find((x) => x.isPlayer && x.state === 'minigame');
    const st = w && stationOf(s, w);
    if (!st) return;
    const p = strikeAt(st);
    const n = q === 'perfect' ? 26 : q === 'good' ? 16 : q === 'crack' ? 4 : 8;
    fx.sparks(p.x, p.y, n, q === 'perfect' ? 1.3 : 1);
  });

  app.ticker.add((t) => {
    // paused: dt = 0 freezes the simulation, animation and particles,
    // while building, moving stations and selecting smiths still work
    const paused = isPaused();
    const dt = paused ? 0 : Math.min(t.deltaMS / 1000, 0.1);
    const s = getState();
    if (!paused) advance(s, dt);

    const m = getMode();
    drawFloor(s);
    syncStations(s, m?.type === 'move' ? m.uid : null);
    drawGhost(s);

    const busyUids = new Set(
      s.workers
        .filter((w) => w.state === 'working' || w.state === 'minigame')
        .map((w) => stationOf(s, w)?.uid),
    );
    const flicker = 0.85 + 0.1 * Math.sin(s.time * 7.3) + 0.05 * Math.sin(s.time * 17.1);
    let anyForge = false;
    for (const st of s.stations) {
      const v = views.get(st.uid)!;
      const busy = busyUids.has(st.uid);
      if (st.kind === 'forge') {
        anyForge ||= busy;
        v.glow!.alpha = (busy ? 0.42 : 0.24) * flicker;
        v.core!.alpha = (busy ? 0.6 : 0.35) * flicker;
        v.smokeT -= dt;
        if (v.smokeT <= 0) {
          v.smokeT = busy ? 0.18 : 0.5;
          const p = onStation(st, 2, -30 * PX);
          fx.smoke(p.x, p.y);
        }
      } else if (st.kind === 'anvil') {
        v.glow!.alpha = busy ? 0.28 * flicker : 0;
      } else if (st.kind === 'barrel' && busy) {
        // steam off the hot blade
        v.smokeT -= dt;
        if (v.smokeT <= 0) {
          v.smokeT = 0.12;
          const p = onStation(st, 0, -18 * PX);
          fx.smoke(p.x, p.y, 0xe4e8ea);
        }
      }
    }
    setForgeLevel(anyForge && !paused ? 1 : 0);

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
        const st = stationOf(s, w);
        if (st) {
          const p = strikeAt(st);
          fx.sparks(p.x, p.y, 10);
        }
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
    hostSize.disconnect();
    app.destroy(true, { children: true });
    texCache.forEach((tex) => tex.destroy(true));
  };
}

/** Colour of what a smith carries in his arms. */
const LOAD_COLOR: Partial<Record<ItemId, number>> = {
  copper_ore: 0xb06a3a,
  coal: 0x2b2522,
  wood: 0x8a5a32,
  tin: 0xa9b0b6,
  copper_ingot: 0xd08048,
  bronze_ingot: 0xb8903e,
};

function stockOf(s: GameState): StockView {
  return {
    ore: count(s, 'copper_ore'),
    coal: count(s, 'coal'),
    wood: count(s, 'wood'),
    ingots: count(s, 'copper_ingot') + count(s, 'bronze_ingot'),
  };
}

/** The station a smith has booked for his current step. */
function stationOf(s: GameState, w: Worker): Station | undefined {
  const job = w.jobId === null ? undefined : s.jobs.find((j) => j.id === w.jobId);
  if (!job || job.stationUid === null) return undefined;
  return s.stations.find((st) => st.uid === job.stationUid);
}

class SmithSprite {
  root = new Container();
  private body: Sprite;
  private hammer: Sprite;
  private bar = new Graphics();
  private load = new Graphics();
  private ring = new Graphics().ellipse(0, 0, 17, 7).stroke({ color: 0xff8a3d, width: 2, alpha: 0.9 });
  private name: Text;
  private walkT = 0;
  private lastX = NaN;
  private lastY = NaN;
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
    this.root.addChild(shadow, this.ring, this.body, this.load, this.hammer, this.bar, this.name);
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
      w.state === 'minigame'
        ? `${w.name} — ваш ход!`
        : w.state === 'waiting'
          ? `${w.name} · ждёт место`
          : queued > 0 ? `${w.name} · ${queued}` : w.name;
    if (selected !== this.ring.visible) {
      this.ring.visible = selected;
      this.name.style.fill = selected ? 0xff8a3d : 0xe8dcc8;
    }

    // animate any movement: walking to work, to a waiting spot, or stepping aside
    const moved = Math.abs(w.x - this.lastX) + Math.abs(w.y - this.lastY) > 1e-4;
    this.lastX = w.x;
    this.lastY = w.y;
    if (moved) {
      this.walkT += dt;
      this.body.texture = this.frames[1 + (Math.floor(this.walkT * 8) % 2)];
    } else {
      this.walkT = 0;
      this.body.texture = this.frames[0];
    }

    const job = w.jobId === null ? undefined : s.jobs.find((j) => j.id === w.jobId);
    const station = stationOf(s, w)?.kind;
    const forging = w.state === 'working' && station === 'anvil' && !coolingOnAir(s, w);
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

    // what he carries: one small bundle per material, stacked in his arms
    this.load.clear();
    carrying(s, w).forEach((c, i) => {
      const y = -22 - i * 6;
      const hot = c.n === 0; // a glowing workpiece between forge and anvil
      const col = hot ? 0xff8a3d : (LOAD_COLOR[c.item] ?? 0x8d939a);
      this.load.rect(-6, y, 12, 6).fill(0x1a1410);
      this.load.rect(-5, y + 1, 10, 4).fill(col);
      this.load.rect(-5, y + 1, 10, 1).fill({ color: 0xffffff, alpha: hot ? 0.5 : 0.2 });
    });

    this.bar.clear();
    const r = job && RECIPE_BY_ID[job.recipeId];
    if (job && r && w.state === 'working' && job.stepIndex < r.steps.length) {
      const f = Math.min(1, job.progress / stepTime(s, r, job.stepIndex));
      this.bar.rect(-18, -50, 36, 4).fill(0x120d0a);
      this.bar.rect(-17, -49, 34 * f, 2).fill(0xff8a3d);
    }
    return landed;
  }
}
