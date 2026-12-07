// Pixel art drawn in code: small canvases painted one "art pixel" at a time,
// shown scaled up with nearest-neighbour filtering. No external assets.

import { Texture } from 'pixi.js';

/** Screen pixels per art pixel. */
export const PX = 3;

export const PAL = {
  outline: '#1a1410',
  skin: '#d9b38c',
  skinDark: '#b48a66',
  hair: '#4a2f1e',
  leather: '#6b4a2b',
  leatherDark: '#4f361f',
  pants: '#3b3129',
  boots: '#241c16',
  metal: '#9aa0a6',
  metalMid: '#6c7177',
  metalDark: '#43474c',
  wood: '#7a5532',
  woodLight: '#93683f',
  woodDark: '#4d3520',
  ember: '#ff8a3d',
  emberHot: '#ffd08a',
  emberDeep: '#c4482a',
  stone: '#6b645d',
  stoneLight: '#7d756c',
  stoneDark: '#48423d',
  soot: '#2a2420',
  copper: '#c7743c',
  copperDark: '#8f4f26',
  bronze: '#b08a3e',
} as const;

/** Small deterministic PRNG so the art is the same on every load. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Lighten (amt > 0) or darken (amt < 0) a hex colour. */
export function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + amt * 255)));
  const r = f(n >> 16);
  const g = f((n >> 8) & 0xff);
  const b = f(n & 0xff);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

export class Painter {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = w;
    this.canvas.height = h;
    this.ctx = this.canvas.getContext('2d')!;
  }

  rect(x: number, y: number, w: number, h: number, color: string) {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x, y, w, h);
  }

  px(x: number, y: number, color: string) {
    this.rect(x, y, 1, 1, color);
  }

  /** Rectangle with a 1px outline. */
  box(x: number, y: number, w: number, h: number, fill: string, line: string = PAL.outline) {
    this.rect(x, y, w, h, line);
    this.rect(x + 1, y + 1, w - 2, h - 2, fill);
  }

  /** Draw a character map: one string per row, chars looked up in the palette. */
  map(x: number, y: number, rows: string[], pal: Record<string, string>) {
    rows.forEach((row, j) => {
      [...row].forEach((ch, i) => {
        const c = pal[ch];
        if (c) this.px(x + i, y + j, c);
      });
    });
  }

  texture() {
    const t = Texture.from(this.canvas);
    t.source.scaleMode = 'nearest';
    return t;
  }
}

/** Soft radial light, white centre to transparent edge, for additive lighting. */
export function lightTexture(size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return Texture.from(c);
}
