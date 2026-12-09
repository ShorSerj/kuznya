// Our own drop-down in the game's style (Ser: the browser's select looks foreign). The menu opens
// below the button (above it when there is no room); the chosen line has a check mark, a line may have a small picture.

import { useRef, useState } from 'react';
import { PixelIcon, type Icon } from './PixelIcon';

export function Dropdown<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { id: T; label: string; icon?: Icon }[];
  onChange: (id: T) => void;
}) {
  const [open, setOpen] = useState(false);
  // opens downward; upward only when the window has no room for the list below the button
  const [up, setUp] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const toggle = () => {
    if (!open && btn.current) {
      const r = btn.current.getBoundingClientRect();
      const box = btn.current.closest('.window')?.getBoundingClientRect();
      const below = (box ? box.bottom : window.innerHeight) - r.bottom;
      const need = options.length * 36 + 12;
      setUp(below < need && r.top - (box ? box.top : 0) > below);
    }
    setOpen(!open);
  };
  const cur = options.find((o) => o.id === value) ?? options[0];
  const pics = options.some((o) => o.icon);
  return (
    <div className="dd">
      <button ref={btn} className={`dd-btn${open ? ' open' : ''}${up ? ' up' : ''}`} onClick={toggle} aria-expanded={open}>
        <span>{cur.label}</span>
        <i className="dd-arrow" />
      </button>
      {open && (
        <div className={`dd-menu${up ? ' up' : ''}`} role="listbox">
          {options.map((o) => (
            <button
              key={o.id}
              role="option"
              aria-selected={o.id === value}
              className={o.id === value ? 'active' : ''}
              onClick={() => {
                onChange(o.id);
                setOpen(false);
              }}
            >
              <span className="dd-check">{o.id === value ? '✓' : ''}</span>
              {pics && <span className="dd-pic">{o.icon && <PixelIcon icon={o.icon} className="dd-icon" />}</span>}
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
