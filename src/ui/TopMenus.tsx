// Drop-down panels of the top toolbar: statistics, bug report, help, settings.

import { useSyncExternalStore } from 'react';
import { isMuted, onMuteChange, setMuted } from '../audio/sound';
import { DAY_SECONDS, ITEMS, MASTERY_CRAFTS, RECIPES } from '../game/data';
import { chestCount, newGame, resetSave, type GameState } from '../game/state';
import { replaceState } from '../game/store';

export type Menu = 'stats' | 'bug' | 'help' | 'settings';

const TITLES: Record<Menu, string> = {
  stats: 'Статистика',
  bug: 'Сообщить об ошибке',
  help: 'Помощь',
  settings: 'Настройки',
};

const ISSUES = 'https://github.com/ShorSerj/kuznya/issues/new';

function Stats({ s }: { s: GameState }) {
  const goods = s.stations.reduce((a, st) => a + (st.kind === 'chest' ? chestCount(st) : 0), 0);
  const mastered = RECIPES.filter((r) => r.level > 0 && (s.mastery[r.id] ?? 0) >= MASTERY_CRAFTS);
  const rows: [string, string | number][] = [
    ['День', Math.floor(s.time / DAY_SECONDS) + 1],
    ['Монеты', s.coins],
    ['Идеи', s.knowledge],
    ['Известно рецептов', s.unlocked.length],
    ['Сделано впервые', s.crafted.map((id) => ITEMS[id].name).join(', ') || 'пока ничего'],
    ['Освоено рецептов', mastered.map((r) => r.name).join(', ') || 'пока ни одного'],
    ['Изделий в сундуках', goods],
    ['Заказов в работе', s.orders.filter((o) => o.accepted).length],
    ['Задач в очереди', s.jobs.length],
  ];
  return (
    <>
      <table className="tb-table">
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <td>{k}</td>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3>Работники</h3>
      <table className="tb-table">
        <tbody>
          {s.workers.map((w) => (
            <tr key={w.id}>
              <td>{w.name}{w.role === 'helper' ? ' (помощник)' : w.role === 'engineer' ? ' (инженер)' : w.role === 'lumberjack' ? ' (лесоруб)' : w.role === 'miner' ? ' (шахтёр)' : ''}</td>
              <td>уровень {w.level}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function Bug({ s }: { s: GameState }) {
  const body = [
    'Что случилось:',
    '',
    'Что ожидали:',
    '',
    '---',
    `День ${Math.floor(s.time / DAY_SECONDS) + 1}, кузнецов ${s.workers.length}, задач в очереди ${s.jobs.length}`,
    `Браузер: ${navigator.userAgent}`,
  ].join('\n');
  const url = `${ISSUES}?title=${encodeURIComponent('Ошибка: ')}&body=${encodeURIComponent(body)}`;
  return (
    <>
      <p className="muted">
        Опишите, что пошло не так и что вы ожидали. Форма откроется на GitHub, день игры и браузер уже вписаны.
      </p>
      <a className="tb-link" href={url} target="_blank" rel="noreferrer">
        Открыть форму
      </a>
    </>
  );
}

function Help() {
  return (
    <>
      <p className="muted">
        Принимайте заказы, ставьте задачи в «Работу», покупайте материалы на «Складе». Готовые изделия кузнецы кладут в сундук:
        кликните сундук, чтобы посмотреть и продать, что в нём. Новый рецепт кузнец куёт в
        мини-игре: Пробел — удар, R — вернуть металл в горн. Освоенные рецепты куются сами.
      </p>
      <p className="muted">
        Лампочка — идеи. Их приносят инженерные чертежи: поставьте «Инженерный чертёж» в «Работу», и кузнец сядет за
        чертёжный стол. Идеи тратятся на навыки «Дерева мастерства» («Развитие»), ещё их приносят цели над деревом.
      </p>
      <h3>Клавиши</h3>
      <table className="tb-table">
        <tbody>
          <tr><td>P</td><td>пауза</td></tr>
          <tr><td>1–6</td><td>разделы нижней панели</td></tr>
          <tr><td>Q / E</td><td>повернуть оборудование при стройке</td></tr>
          <tr><td>Esc</td><td>закрыть окно, выйти из стройки</td></tr>
        </tbody>
      </table>
    </>
  );
}

function Settings({ onClose }: { onClose: () => void }) {
  const muted = useSyncExternalStore(onMuteChange, isMuted);
  const restart = (mode: 'test' | 'normal') => {
    const name = mode === 'test' ? 'тестовый режим' : 'обычную игру';
    if (!window.confirm(`Начать заново (${name})? Прогресс будет удалён.`)) return;
    resetSave();
    replaceState(newGame(Math.random, mode));
    onClose();
  };
  return (
    <div className="tb-settings">
      <label className="toggle">
        <input type="checkbox" checked={!muted} onChange={(e) => setMuted(!e.target.checked)} />
        Звук
      </label>
      <button className="small has-tip" data-tip="Всё открыто, много монет, идей и очков чертежей" onClick={() => restart('test')}>
        Заново: тестовый режим
      </button>
      <button className="small has-tip" data-tip="Обычный баланс: мало денег, всё изучается" onClick={() => restart('normal')}>
        Заново: обычная игра
      </button>
    </div>
  );
}

export function TopMenu({ s, menu, onClose }: { s: GameState; menu: Menu; onClose: () => void }) {
  return (
    <div className={`tb-menu tb-menu-${menu}`} role="dialog" aria-label={TITLES[menu]}>
      <div className="window-head">
        <h2>{TITLES[menu]}</h2>
        <button className="small ghost" onClick={onClose} title="Закрыть (Esc)" aria-label="Закрыть">
          ×
        </button>
      </div>
      <div className="window-body">
        {menu === 'stats' && <Stats s={s} />}
        {menu === 'bug' && <Bug s={s} />}
        {menu === 'help' && <Help />}
        {menu === 'settings' && <Settings onClose={onClose} />}
      </div>
    </div>
  );
}
