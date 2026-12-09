// Storages for one material that show their stock piece by piece: ingots on a low
// wooden pallet, logs on an iron rack; the chest for finished goods.
// Plus pixel icons for the count tags over them.

import { Container, Graphics, Sprite, Text, type Texture } from 'pixi.js';
import type { Icon } from '../ui/PixelIcon';
import { MATERIAL_ICONS } from '../ui/materialIcons';
import { PAL, PX, Painter, shade } from './pixel';

/** How many ingots a pallet shows: two layers of 5 x 3, one per ingot up to a full storage. */
export const PALLET_SLOTS = 30;
/** How many log ends a rack shows when full: 4 rows of 4. */
export const RACK_SLOTS = 16;

const INGOT: Record<string, { top: string; body: string; side: string }> = {
  copper_ingot: { top: '#e8a46a', body: PAL.copper, side: PAL.copperDark },
  bronze_ingot: { top: '#d8b46a', body: PAL.bronze, side: '#7a5e26' },
};

/** Low pallet in a carved wooden frame with ingots laid in rows, 20 x 20; n ingots shown. */
export function ingotPalletArt(item: string, n: number) {
  const p = new Painter(20, 20);
  const c = INGOT[item] ?? INGOT.copper_ingot;
  // the frame: top face, carved border, front edge
  p.box(0, 5, 20, 14, PAL.wood);
  p.rect(1, 6, 18, 1, PAL.woodLight);
  for (let x = 2; x < 18; x += 2) {
    p.px(x, 6, PAL.woodDark); // carving along the back and front rails
    p.px(x + 1, 16, PAL.woodDark);
  }
  for (let y = 8; y < 16; y += 2) {
    p.px(1, y, PAL.woodDark);
    p.px(18, y + 1, PAL.woodDark);
  }
  p.rect(0, 18, 20, 2, PAL.woodDark);
  p.rect(1, 18, 18, 1, shade(PAL.woodDark, 0.04));
  // the bed inside the frame
  p.rect(2, 7, 16, 10, '#2e241c');
  // ingots: 3 x 3 each (lit top, body, shadowed side), first layer back to front, then the second
  const shown = Math.max(0, Math.min(PALLET_SLOTS, n));
  for (let i = 0; i < shown; i++) {
    const layer = Math.floor(i / 15);
    const k = i % 15;
    const row = Math.floor(k / 5);
    const col = k % 5;
    const x = 2 + col * 3 + (layer ? 1 : 0);
    const y = 7 + row * 3 - layer * 2;
    p.rect(x, y, 3, 3, c.body);
    p.rect(x, y, 3, 1, c.top);
    p.rect(x, y + 2, 3, 1, c.side);
    p.px(x + 2, y + 1, c.side);
  }
  return p.texture();
}

/** Iron rack with logs stacked on it, cut ends to the front, 20 x 22; n logs shown, bottom row first. */
export function woodRackArt(n: number) {
  const p = new Painter(20, 22);
  const iron = '#1b1715';
  const ironHi = '#3a3532';
  // base bar and the two end frames with curled tops
  p.rect(1, 19, 18, 2, iron);
  p.rect(2, 19, 16, 1, ironHi);
  for (const x of [0, 18]) p.rect(x, 3, 2, 18, iron);
  p.px(1, 3, ironHi);
  p.px(18, 3, ironHi);
  p.rect(0, 2, 1, 1, iron); // curls outwards
  p.rect(19, 2, 1, 1, iron);
  // logs: rows of 4, every other row shifted half a log, like a laid woodpile
  const shown = Math.max(0, Math.min(RACK_SLOTS, n));
  const bark = PAL.woodDark;
  const end = '#d0a46c';
  const ring = '#9c6e40';
  const rows = Math.ceil(shown / 4);
  // shadow inside the pile, seen between the round ends
  if (shown) p.rect(2, 15 - (rows - 1) * 4, 17, (rows - 1) * 4 + 4, '#21170f');
  for (let i = 0; i < shown; i++) {
    const r = Math.floor(i / 4);
    const c = i % 4;
    const x = 2 + c * 4 + (r % 2 ? 1 : 0);
    const y = 15 - r * 4;
    // bark of the top row shows behind its ends
    if (r === rows - 1) {
      p.rect(x, y - 2, 4, 2, shade(bark, (c % 2) * 0.04));
      p.px(x + 1, y - 2, PAL.wood);
    }
    // a round cut end: dark bark rim, light wood, a ring; corners left as the gap between logs
    p.map(x, y, ['.bb.', 'blwb', 'bwrb', '.bb.'], { b: bark, w: end, l: shade(end, 0.08), r: ring });
  }
  // front feet of the frame over the bottom row
  p.rect(0, 17, 2, 4, iron);
  p.rect(18, 17, 2, 4, iron);
  return p.texture();
}

/**
 * Wooden chest with iron bands and a brass lock, 18 x 18, lid closed. When it holds goods
 * the lid sits a little ajar with a glint of metal under it; a full chest bulges more.
 */
export function chestArt(fill: 0 | 1 | 2) {
  const p = new Painter(18, 18);
  const iron = PAL.metalDark;
  const brass = '#c9a24a';
  const gap = fill === 2 ? 2 : fill;
  // lid: top face and its front lip, lifted by the gap
  const ly = 2 - gap;
  p.box(1, ly, 16, 7, PAL.wood);
  p.rect(2, ly + 1, 14, 1, PAL.woodLight);
  p.rect(2, ly + 4, 14, 1, PAL.woodDark);
  // something inside shows through the open gap
  if (gap > 0) {
    p.rect(1, ly + 7, 16, gap, '#120d0a');
    p.rect(4, ly + 7, 3, 1, PAL.metal);
    p.rect(10, ly + 7, 4, 1, PAL.copper);
    if (gap > 1) p.rect(7, ly + 8, 3, 1, PAL.bronze);
  }
  // body
  p.box(0, 9, 18, 9, PAL.wood);
  p.rect(1, 10, 16, 1, PAL.woodLight);
  p.rect(1, 13, 16, 1, PAL.woodDark);
  p.rect(1, 16, 16, 1, shade(PAL.woodDark, -0.04));
  // iron bands over lid and body, with rivets
  for (const x of [3, 13]) {
    p.rect(x, ly + 1, 2, 6, iron);
    p.rect(x, 10, 2, 7, iron);
    p.px(x, 11, PAL.metal);
    p.px(x + 1, 15, PAL.metal);
  }
  // lock plate on the front, keyhole
  p.box(7, 8, 4, 5, brass);
  p.px(8, 10, '#3a2a14');
  p.px(8, 11, '#3a2a14');
  return p.texture();
}

/** A pixel icon as a texture, for the count tags. */
export function iconArt(icon: Icon) {
  const h = icon.rows.length;
  const w = icon.rows[0].length;
  const p = new Painter(w, h);
  p.map(0, 0, icon.rows, icon.pal);
  return p.texture();
}

const iconTex = new Map<string, Texture>();

/** Count tag over a storage: a small dark plate with the material icon and the number held, centred on x = 0, bottom at y = 0. */
export function countTag(item: string) {
  let tex = iconTex.get(item);
  if (!tex) iconTex.set(item, (tex = iconArt(MATERIAL_ICONS[item])));
  const box = new Container();
  const plate = new Graphics()
    .roundRect(-6 * PX, -12 * PX, 12 * PX, 11 * PX, 2 * PX)
    .fill({ color: 0x15110e, alpha: 0.92 })
    .stroke({ color: 0x4a3b2e, width: PX / 2 });
  const icon = new Sprite(tex);
  icon.scale.set(PX * 0.8);
  icon.position.set(-5 * PX, -11.5 * PX);
  const text = new Text({
    text: '0',
    style: { fontFamily: 'system-ui, sans-serif', fontSize: 14, fontWeight: '700', fill: 0xffffff, stroke: { color: 0x120d0a, width: 3 } },
  });
  text.anchor.set(1, 1);
  text.position.set(5 * PX, -0.5 * PX);
  box.addChild(plate, icon, text);
  return { box, text };
}
