// Resource counters of the top toolbar: a pixel icon and a count per
// resource, with a short +/- flash when a number changes.

import { useEffect, useRef, useState } from 'react';
import { ITEMS, MATERIALS } from '../game/data';
import { count, knownMaterial, storageCap, type GameState } from '../game/state';
import { PixelIcon, type Icon } from './PixelIcon';
import { TOP_ICONS } from './topIcons';
import { MATERIAL_ICONS } from './materialIcons';

const OUT = '#1a1410';

export const ICONS: Record<string, Icon> = {
  idea: TOP_ICONS.idea,
  coins: {
    pal: { o: OUT, y: '#e0b04a', h: '#f6d98a', d: '#a87a2a' },
    rows: [
      '..........',
      '...oooo...',
      '..oyyyyo..',
      '.oyhyyyyo.',
      '.oyhyyyyo.',
      '.oyhyydyo.',
      '.oyyyydyo.',
      '..oyyddo..',
      '...oooo...',
      '..........',
    ],
  },
  ...MATERIAL_ICONS,
};

/** big: a wide plate with the number first and the icon after it (coins, ideas). */
export function Resource({ id, label, value, cap, big }: { id: string; label: string; value: number; cap?: number; big?: boolean }) {
  const prev = useRef(value);
  const [delta, setDelta] = useState<{ n: number; key: number } | null>(null);
  useEffect(() => {
    const d = value - prev.current;
    prev.current = value;
    if (d === 0) return;
    setDelta({ n: d, key: Date.now() });
    const t = setTimeout(() => setDelta(null), 1200);
    return () => clearTimeout(t);
  }, [value]);
  return (
    <div className={`res ${big ? 'res-big' : ''} ${value < 0 ? 'res-neg' : ''}`} data-tip={label} aria-label={label}>
      {!big && <PixelIcon icon={ICONS[id]} />}
      <b>{value}</b>
      {big && <PixelIcon icon={ICONS[id]} />}
      {cap !== undefined && <small className={value >= cap ? 'res-full' : ''}>/{cap}</small>}
      {delta && (
        <span key={delta.key} className={`res-delta ${delta.n > 0 ? 'up' : 'down'}`}>
          {delta.n > 0 ? `+${delta.n}` : delta.n}
        </span>
      )}
    </div>
  );
}


/** Materials the smithy knows of, with their storage room. */
export function Materials({ s }: { s: GameState }) {
  return (
    <div className="tb-mats">
      {MATERIALS.filter((id) => knownMaterial(s, id)).map((id) => (
        <Resource
          key={id}
          id={id}
          label={`${ITEMS[id].name}: место на складе ${storageCap(s, id)}`}
          value={count(s, id)}
          cap={storageCap(s, id)}
        />
      ))}
    </div>
  );
}
