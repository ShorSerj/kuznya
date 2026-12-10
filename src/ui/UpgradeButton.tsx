// Arrow icon at the top of a storage / chest window: upgrade it to level 2 for the price difference.
// A level-2 one shows a «2 ур.» tag instead.

import { storeCost } from '../game/data';
import { upgradeBlocker, upgradeStation, type GameState, type Station } from '../game/state';
import { act } from '../game/store';

export function UpgradeButton({ s, st }: { s: GameState; st: Station }) {
  if (st.lvl === 2) return <span className="lvl-tag">{st.kind === 'smelter' ? 'обмазана' : st.kind === 'forge' ? 'с мехами' : '2 ур.'}</span>;
  const why = upgradeBlocker(s, st.uid);
  const price = storeCost(st.kind, 2) - storeCost(st.kind);
  const what = st.kind === 'chest' ? 'сундук вмещает 40 изделий' : st.kind === 'forge' ? 'меха: нагрев в горне на 25% быстрее' : st.kind === 'smelter' ? 'обмазка: плавка на 20% быстрее, каждый 4-й слиток лишний' : 'хранилище вмещает 60 шт.';
  const verb = st.kind === 'smelter' ? 'Обмазать' : st.kind === 'forge' ? 'Поставить меха' : 'Улучшить до 2 ур.';
  return (
    <button
      className={`small upgrade-btn has-tip${why ? ' off' : ''}`}
      aria-disabled={why !== null}
      aria-label={verb}
      data-tip={why ? `${verb}: ${why}` : `${verb} за ${price} мон.: ${what}`}
      onClick={() => why === null && act((g) => upgradeStation(g, st.uid))}
    >
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <path d="M8 1 L14 8 H10 V14 H6 V8 H2 Z" fill="currentColor" />
      </svg>
      <span>{price}</span>
    </button>
  );
}
