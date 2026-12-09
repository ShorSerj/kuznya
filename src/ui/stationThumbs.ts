// Thumbnails for the «Мастерская» tiles: the same pixel art the 2D scene draws,
// painted once and kept as data URLs (shown scaled up with pixelated rendering).

import type { ItemId, StationKind } from '../game/data';
import { anvilArt, barrelArt, binArt, draftingArt, forgeArt, smithArt, storageArt, workbenchArt } from '../scene/art';
import { chestArt, ingotPalletArt, woodRackArt } from '../scene/storeArt';
import type { Texture } from 'pixi.js';

const cache = new Map<string, string>();

function url(key: string, make: () => Texture) {
  let u = cache.get(key);
  if (!u) {
    const t = make();
    // Painter textures wrap its canvas
    u = (t.source.resource as HTMLCanvasElement).toDataURL();
    cache.set(key, u);
  }
  return u;
}

/** Picture of a station as it stands in the workshop; storages are shown part full. */
export function stationThumb(kind: StationKind, item?: ItemId, bellows = false) {
  switch (kind) {
    case 'forge':
      return url(`forge:${bellows}`, () => forgeArt(bellows));
    case 'anvil':
      return url('anvil', anvilArt);
    case 'workbench':
      return url('workbench', workbenchArt);
    case 'drafting':
      return url('drafting', draftingArt);
    case 'barrel':
      return url('barrel', barrelArt);
    case 'chest':
      return url('chest', () => chestArt(1));
    case 'storage':
      return url('storage', () => storageArt({ ore: 6, coal: 6, wood: 6, ingots: 6 }));
    case 'bin': {
      const it = item ?? 'copper_ingot';
      if (it.endsWith('_ingot')) return url(`pallet:${it}`, () => ingotPalletArt(it, 14));
      if (it === 'wood') return url('rack', () => woodRackArt(10));
      return url(`bin:${it}`, () => binArt(it, 0.6));
    }
  }
}

/** A hired smith, for the «Работники» tab. */
export function smithThumb() {
  return url('smith', () => smithArt('#5f6b3a', 0));
}
