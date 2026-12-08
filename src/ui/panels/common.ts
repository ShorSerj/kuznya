// Small helpers shared by the tabs.

import { ITEMS, type ItemId } from '../../game/data';

export function inputsText(inputs: Partial<Record<ItemId, number>>) {
  return Object.entries(inputs)
    .map(([id, n]) => `${ITEMS[id as ItemId].name} ×${n}`)
    .join(', ');
}
