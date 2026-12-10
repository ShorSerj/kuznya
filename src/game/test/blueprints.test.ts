import { describe, expect, it } from 'vitest';
import { BP_MAX_LEVEL, BP_UPGRADE_COST, RECIPE_BY_ID } from '../data';
import { blueprintLevel, blueprintUpgradeCost, sellPrice, upgradeBlueprint } from '../state';
import { blueprintCards } from '../blueprints';
import { newGame } from './setup';

describe('blueprints catalogue', () => {
  it('lists every item recipe, known ones first', () => {
    const s = newGame();
    const all = blueprintCards(s, 'all', 'price');
    expect(all.map((c) => c.item).sort()).toEqual(['axe', 'horseshoe', 'knife', 'nails']);
    const firstUnknown = all.findIndex((c) => !c.known);
    expect(all.slice(firstUnknown).every((c) => !c.known)).toBe(true);
    expect(all[0].known).toBe(true);
  });

  it('keeps semi-finished ingots out of the catalogue', () => {
    const items = blueprintCards(newGame(), 'all', 'price').map((c) => c.item);
    expect(items).not.toContain('copper_ingot');
    expect(items).not.toContain('bronze_ingot');
  });

  it('filters by category and sorts by name', () => {
    const s = newGame();
    expect(blueprintCards(s, 'weapons', 'price')).toEqual([]);
    const names = blueprintCards(s, 'inventory', 'name').map((c) => c.item);
    expect(names).toEqual(['nails', 'horseshoe', 'knife']); // known by name (Гвозди, Подкова), then the locked Нож
  });

  it('shows the arrow only when ideas cover the next improvement', () => {
    const s = newGame();
    const arrow = () => blueprintCards(s, 'inventory', 'price').find((c) => c.item === 'nails')!.canUpgrade;
    s.knowledge = BP_UPGRADE_COST[0] - 1;
    expect(arrow()).toBe(false);
    s.knowledge = BP_UPGRADE_COST[0];
    expect(arrow()).toBe(true);
  });

  it('improving a blueprint costs ideas, raises prices and stops at the top', () => {
    const s = newGame();
    const nails = RECIPE_BY_ID.nails;
    s.knowledge = 100;
    const base = sellPrice(s, 'nails@1');
    expect(upgradeBlueprint(s, 'nails')).toBe(true);
    expect(s.knowledge).toBe(100 - BP_UPGRADE_COST[0]);
    expect(blueprintLevel(s, 'nails')).toBe(1);
    expect(sellPrice(s, 'nails@1')).toBeGreaterThan(base);
    for (let i = 1; i < BP_MAX_LEVEL; i++) expect(upgradeBlueprint(s, 'nails')).toBe(true);
    expect(upgradeBlueprint(s, 'nails')).toBe(false);
    expect(blueprintUpgradeCost(s, nails)).toBeNull();
  });

  it('refuses without ideas or for a blueprint not learned yet', () => {
    const s = newGame();
    s.knowledge = 0;
    expect(upgradeBlueprint(s, 'nails')).toBe(false);
    s.knowledge = 100;
    expect(upgradeBlueprint(s, 'axe')).toBe(false); // not learned
    expect(s.knowledge).toBe(100);
  });
});
