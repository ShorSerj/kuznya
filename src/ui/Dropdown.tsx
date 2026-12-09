// Our own drop-down in the game's style (Ser: the browser's select looks foreign). The menu opens
// above the button; the chosen line has a check mark, a line may have a small picture.

import { useState } from 'react';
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
  const cur = options.find((o) => o.id === value) ?? options[0];
  const pics = options.some((o) => o.icon);
  return (
    <div className="dd">
      <button className={`dd-btn${open ? ' open' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>{cur.label}</span>
        <i className="dd-arrow" />
      </button>
      {open && (
        <div className="dd-menu" role="listbox">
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
