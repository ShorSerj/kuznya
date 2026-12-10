import { describe, expect, it } from 'vitest';
import { MASTERY_CRAFTS } from '../data';
import { blueprintCards } from '../blueprints';
import { newGame } from './setup';

describe('blueprints catalogue', () => {
  it('lists every item recipe, known ones first', () => {
    const s = newGame();
    const all = blueprintCards(s, 'all', 'price');
    expect(all.map((c) => c.item).sort()).toEqual(['axe', 'bronze_ingot', 'copper_ingot', 'horseshoe', 'knife', 'nails']);
    const firstUnknown = all.findIndex((c) => !c.known);
    expect(all.slice(firstUnknown).every((c) => !c.known)).toBe(true);
    expect(all[0].known).toBe(true);
  });

  it('filters by category and sorts by name', () => {
    const s = newGame();
    expect(blueprintCards(s, 'ingots', 'price').map((c) => c.item)).toEqual(['copper_ingot', 'bronze_ingot']) // the learned one first;
    expect(blueprintCards(s, 'weapons', 'price')).toEqual([]);
    const names = blueprintCards(s, 'inventory', 'name').map((c) => c.item);
    expect(names).toEqual(['nails', 'horseshoe', 'knife']); // known by name (Гвозди, Подкова), then the locked Нож
  });

  it('counts crafts left to master a recipe', () => {
    const s = newGame();
    const nails = () => blueprintCards(s, 'inventory', 'price').find((c) => c.item === 'nails')!;
    expect(nails().toMaster).toBe(MASTERY_CRAFTS);
    s.mastery.nails = 2;
    expect(nails().toMaster).toBe(MASTERY_CRAFTS - 2);
    expect(blueprintCards(s, 'ingots', 'price').every((c) => c.toMaster === 0)).toBe(true);
  });
});
