// A worker's card, as in the «Работники» window and the hiring window: level badge top left,
// specialty badge top right, portrait, name ribbon, stat pips on parchment.

import { STAT_MAX } from '../game/data';
import { statOf, type StatId, type WorkerStats } from '../game/state';
import { shirtOf } from '../scene3d/palette';
import { PixelIcon } from './PixelIcon';
import { smithPortrait } from './stationThumbs';
import { SPECIALTIES, STAT_ICONS, STAT_NAMES } from './workerIcons';

export const STATS: StatId[] = ['speed', 'smithing', 'carpentry'];

/** What a card shows: a smith at work here or someone asking for work. */
export interface Person {
  name: string;
  level: number;
  stats: WorkerStats;
  isPlayer?: boolean;
}

export function StatPips({ p, st }: { p: Person; st: StatId }) {
  const n = statOf(p, st);
  return (
    <span className="wstat has-tip" data-tip={`${STAT_NAMES[st]}: ${n} из ${STAT_MAX}`}>
      <PixelIcon icon={STAT_ICONS[st]} className="wstat-icon" />
      <span className="pips">
        {Array.from({ length: STAT_MAX }, (_, i) => (
          <i key={i} className={i < n ? 'on' : ''} />
        ))}
      </span>
    </span>
  );
}

export function WorkerCard({ p, title, selected, onClick }: { p: Person; title?: string; selected?: boolean; onClick?: () => void }) {
  // every worker is a smith so far
  const spec = SPECIALTIES.smith;
  const body = (
    <>
      <span className="wcard-pic">
        <img src={smithPortrait(shirtOf(!!p.isPlayer))} alt="" draggable={false} />
      </span>
      <span className="wcard-lvl has-tip" data-tip={`Уровень ${p.level}`}>
        {p.level}
      </span>
      <span className="wcard-spec has-tip" data-tip={spec.name}>
        <PixelIcon icon={spec.icon} className="wcard-spec-icon" />
      </span>
      <span className="wcard-name">{p.name}</span>
      <span className="wcard-stats">
        {STATS.map((st) => (
          <StatPips key={st} p={p} st={st} />
        ))}
      </span>
    </>
  );
  return onClick ? (
    <button className={`wcard${selected ? ' selected' : ''}${title ? ' has-tip' : ''}`} data-tip={title} onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className="wcard">
      {body}
    </div>
  );
}
