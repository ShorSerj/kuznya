// Resource counters of the top toolbar: a pixel icon and a count per
// resource, with a short +/- flash when a number changes.

import { useEffect, useRef, useState } from 'react';
import { ITEMS, MATERIALS } from '../game/data';
import { count, knownMaterial, storageCap, type GameState } from '../game/state';
import { PixelIcon, type Icon } from './PixelIcon';
import { TOP_ICONS } from './topIcons';

const OUT = '#1a1410';

const ICONS: Record<string, Icon> = {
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
  copper_ore: {
    pal: { o: OUT, s: '#6b645d', l: '#857c72', c: '#c7743c', h: '#e09a5e' },
    rows: [
      '..........',
      '...oooo...',
      '..olslso..',
      '.olschsso.',
      '.osscsslo.',
      'oslsssccso',
      'osshcsssso',
      'osssslssco',
      '.oooooooo.',
      '..........',
    ],
  },
  tin: {
    pal: { o: OUT, t: '#a9b0b6', h: '#d4d9dd', d: '#6c7177' },
    rows: [
      '..........',
      '..........',
      '...oooo...',
      '..ohhtto..',
      '.ohttttdo.',
      '.otttttdo.',
      'oottttddoo',
      'ohtttddddo',
      'oooooooooo',
      '..........',
    ],
  },
  coal: {
    pal: { o: '#0e0b09', c: '#2c2724', h: '#4f4844' },
    rows: [
      '..........',
      '..........',
      '....ooo...',
      '...ohcco..',
      '..ohccco..',
      '.oocccooo.',
      'ohcccohcco',
      'occccocccо',
      '.oooo.ooo.',
      '..........',
    ],
  },
  wood: {
    pal: { o: OUT, w: '#7a5532', l: '#93683f', r: '#c9a26b', d: '#4d3520' },
    rows: [
      '..........',
      '.oooooooo.',
      'orrowwwwlo',
      'ordrowwwwo',
      '.oooooooo.',
      '.oooooooo.',
      'orrowwwwlo',
      'ordrowwwwo',
      '.oooooooo.',
      '..........',
    ],
  },
  copper_ingot: {
    pal: { o: OUT, c: '#c7743c', h: '#e8a46a', d: '#8f4f26' },
    rows: [
      '..........',
      '..........',
      '..........',
      '..oooooo..',
      '.ohhhhhco.',
      '.ohcccccdo',
      'occcccccdo',
      'oddddddddo',
      'oooooooooo',
      '..........',
    ],
  },
  bronze_ingot: {
    pal: { o: OUT, c: '#b08a3e', h: '#d8b46a', d: '#7a5e26' },
    rows: [
      '..........',
      '..........',
      '..........',
      '..oooooo..',
      '.ohhhhhco.',
      '.ohcccccdo',
      'occcccccdo',
      'oddddddddo',
      'oooooooooo',
      '..........',
    ],
  },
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
