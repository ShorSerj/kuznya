// The top toolbar: game speed, clock and day on the left; statistics, coins
// and ideas in the middle; bug report, help and settings on the right.
// Each of the four buttons drops down its own panel (TopMenus.tsx).

import { useEffect, useState } from 'react';
import { DAY_SECONDS, WORK_END_HOUR, WORK_START_HOUR } from '../game/data';
import type { GameState } from '../game/state';
import { getSpeed, isPaused, setSpeed, togglePause, type Speed } from '../game/store';
import { PixelIcon } from './PixelIcon';
import { Materials, Resource } from './ResourceBar';
import { TOP_ICONS } from './topIcons';
import { TopMenu, type Menu } from './TopMenus';

/** One game day is the working day, 09:00 to 19:00; after 19:00 the clock stands until the next day starts. */
export function clockText(time: number, dayOver = false) {
  if (dayOver) return `${WORK_END_HOUR}:00`;
  const frac = (time % DAY_SECONDS) / DAY_SECONDS;
  // ten-minute steps: a minute-by-minute clock would flicker at this pace
  const mins = Math.floor((frac * (WORK_END_HOUR - WORK_START_HOUR) * 60) / 10) * 10 + WORK_START_HOUR * 60;
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function SpeedBtn({ on, title, onClick, children }: { on: boolean; title: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button className={`tb-speed ${on ? 'on' : ''}`} onClick={onClick} title={title} aria-label={title} aria-pressed={on}>
      <svg viewBox="0 0 12 10" aria-hidden>
        {children}
      </svg>
    </button>
  );
}

/** A play triangle starting at x, 6 wide. */
const tri = (x: number) => `${x},1 ${x + 6},5 ${x},9`;

export function TopBar({ s }: { s: GameState }) {
  const paused = isPaused();
  const speed = getSpeed();
  const [menu, setMenu] = useState<Menu | null>(null);
  const toggle = (m: Menu) => setMenu((cur) => (cur === m ? null : m));

  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menu]);

  const fast = () => setSpeed(speed === 2 && !paused ? 3 : (2 as Speed));
  return (
    <header className="topbar">
      <div className="tb-seg tb-left">
        <SpeedBtn on={paused} title="Пауза (P)" onClick={togglePause}>
          <rect x={2} y={1} width={3} height={8} fill="currentColor" />
          <rect x={7} y={1} width={3} height={8} fill="currentColor" />
        </SpeedBtn>
        <SpeedBtn on={!paused && speed === 1} title="Обычная скорость" onClick={() => setSpeed(1)}>
          <polygon points={tri(3)} fill="currentColor" />
        </SpeedBtn>
        <SpeedBtn
          on={!paused && speed > 1}
          title={speed === 2 && !paused ? 'Быстрее: ×3' : 'Быстро: ×2'}
          onClick={fast}
        >
          <polygon points={tri(0)} fill="currentColor" />
          <polygon points={tri(6)} fill="currentColor" />
        </SpeedBtn>
        <span className="tb-mult" aria-live="polite">{!paused && speed > 1 ? `×${speed}` : ''}</span>
        <span className="tb-clock" title="Время в кузне">{clockText(s.time, s.dayOver)}</span>
        <span className="tb-day" title="Текущий день">
          <PixelIcon icon={TOP_ICONS.calendar} className="tb-icon" />
          День {Math.floor(s.time / DAY_SECONDS) + 1}
        </span>
      </div>
      <div className="tb-seg tb-mid">
        <button
          className={`tb-btn ${menu === 'stats' ? 'on' : ''}`}
          onClick={() => toggle('stats')}
          title="Статистика"
          aria-label="Статистика"
        >
          <PixelIcon icon={TOP_ICONS.stats} className="tb-icon" />
        </button>
        <Resource id="coins" label="Монеты" value={s.coins} big />
        <Resource
          id="idea"
          label="Идеи: за инженерные чертежи, первые изделия, заказы и цели. Нужны для «Дерева мастерства»"
          value={s.knowledge}
          big
        />
        <Materials s={s} />
      </div>
      <div className="tb-seg tb-right">
        {(
          [
            ['bug', 'Сообщить об ошибке'],
            ['help', 'Помощь'],
            ['settings', 'Настройки'],
          ] as const
        ).map(([id, title]) => (
          <button
            key={id}
            className={`tb-btn ${menu === id ? 'on' : ''}`}
            onClick={() => toggle(id)}
            title={title}
            aria-label={title}
          >
            <PixelIcon icon={TOP_ICONS[id]} className="tb-icon" />
          </button>
        ))}
      </div>
      {menu && <TopMenu s={s} menu={menu} onClose={() => setMenu(null)} />}
    </header>
  );
}
