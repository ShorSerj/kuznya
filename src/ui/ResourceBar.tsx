// Strategy-game style resource strip across the top: a pixel icon and a
// count per resource, with a short +/- flash when a number changes.

import { useEffect, useRef, useState } from 'react';
import { DAY_SECONDS, ITEMS, MATERIALS } from '../game/data';
import { count, storageCap, type GameState } from '../game/state';

// 10x10 pixel icons. Letters map to colours in each icon's palette, '.' is empty.
type Icon = { rows: string[]; pal: Record<string, string> };

const OUT = '#1a1410';

const ICONS: Record<string, Icon> = {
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
  knowledge: {
    pal: { o: OUT, p: '#e8dcc8', s: '#bfae92', r: '#9c4a24', l: '#6b5a48' },
    rows: [
      '..........',
      '.oooooooo.',
      '.orppppro.',
      '.orpllpro.',
      '.orppppro.',
      '.orpllpro.',
      '.orppppro.',
      '.orssssro.',
      '.oooooooo.',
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

function PixelIcon({ icon }: { icon: Icon }) {
  const rects = [];
  for (let y = 0; y < icon.rows.length; y++) {
    for (let x = 0; x < icon.rows[y].length; x++) {
      const fill = icon.pal[icon.rows[y][x]];
      if (fill) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={fill} />);
    }
  }
  return (
    <svg className="res-icon" viewBox="0 0 10 10" shapeRendering="crispEdges" aria-hidden>
      {rects}
    </svg>
  );
}

function Resource({ id, label, value, cap }: { id: string; label: string; value: number; cap?: number }) {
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
    <div className={`res ${value < 0 ? 'res-neg' : ''}`} data-tip={label} aria-label={label}>
      <PixelIcon icon={ICONS[id]} />
      <b>{value}</b>
      {cap !== undefined && <small className={value >= cap ? 'res-full' : ''}>/{cap}</small>}
      {delta && (
        <span key={delta.key} className={`res-delta ${delta.n > 0 ? 'up' : 'down'}`}>
          {delta.n > 0 ? `+${delta.n}` : delta.n}
        </span>
      )}
    </div>
  );
}


export function ResourceBar({ s, paused, onPause }: { s: GameState; paused: boolean; onPause: () => void }) {
  return (
    <div className="resbar">
      <Resource id="coins" label="Монеты" value={s.coins} />
      <Resource id="knowledge" label="Знания" value={s.knowledge} />
      <span className="res-sep" />
      {MATERIALS.map((id) => (
        <Resource
          key={id}
          id={id}
          label={`${ITEMS[id].name}: место на складе ${storageCap(s, id)}`}
          value={count(s, id)}
          cap={storageCap(s, id)}
        />
      ))}
      <span className="res-sep" />
      <div className="res res-day" data-tip="Текущий день">
        День <b>{Math.floor(s.time / DAY_SECONDS) + 1}</b>
      </div>
      <button
        className={`res-pause ${paused ? 'on' : ''}`}
        onClick={onPause}
        title={paused ? 'Продолжить (P)' : 'Пауза (P)'}
        aria-label={paused ? 'Продолжить' : 'Пауза'}
        aria-pressed={paused}
      >
        <svg viewBox="0 0 10 10" shapeRendering="crispEdges" aria-hidden>
          {paused ? (
            <path d="M3 2h1v1h1v1h1v1h1v1h-1v1h-1v1h-1v1h-1z" fill="currentColor" />
          ) : (
            <>
              <rect x={2} y={2} width={2} height={6} fill="currentColor" />
              <rect x={6} y={2} width={2} height={6} fill="currentColor" />
            </>
          )}
        </svg>
        {paused ? 'Продолжить' : 'Пауза'}
      </button>
    </div>
  );
}
