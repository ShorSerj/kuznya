import { describe, expect, it } from 'vitest';
import { RECIPES, RECIPE_BY_ID } from '../data';
import { enqueue, stock, unlockBlueprint, minigameSwitch } from '../state';
import { blueprintCards, unlockCards } from '../blueprints';
import { newGame, runUntil } from './setup';

minigameSwitch.on = false; // forged parts run on their own here
const WOOD_ONLY = ['mallet', 'wood_stool'];
const MIXED = ['bucket', 'shovel', 'pitchfork', 'casket'];

describe('carpentry and mixed goods', () => {
  it('wood-only goods use the workbench alone; mixed goods have a forged part and a wooden one', () => {
    for (const id of WOOD_ONLY) {
      const r = RECIPE_BY_ID[id];
      expect(r.steps.every((st) => st.station === 'workbench'), id).toBe(true);
      expect(Object.keys(r.inputs)).toEqual(['wood']);
      expect(r.steps.some((st) => st.shaping), id).toBe(true);
    }
    for (const id of MIXED) {
      const r = RECIPE_BY_ID[id];
      expect(r.inputs.wood, id).toBeGreaterThan(0);
      expect(r.steps.some((st) => st.forging), id).toBe(true);
      expect(r.steps[r.steps.length - 1].station, id).toBe('workbench');
    }
  });

  it('they wait in «Новый чертёж» and join the catalogue once unlocked', () => {
    const s = newGame();
    s.bpPoints = 9;
    const ids = [...WOOD_ONLY, ...MIXED];
    const waiting = unlockCards(s, true).map((c) => c.key).concat(unlockCards(s, false).map((c) => c.key));
    for (const id of ids) expect(waiting).toContain(id);
    expect(blueprintCards(s, 'all', 'price').map((c) => c.item)).not.toContain('mallet');
    expect(unlockBlueprint(s, 'mallet')).toBe(true);
    expect(blueprintCards(s, 'tools', 'price').map((c) => c.item)).toContain('mallet');
    expect(unlockBlueprint(s, 'pitchfork')).toBe(false); // «Плавка бронзы» not learned
    expect(RECIPES.filter((r) => ids.includes(r.id)).every((r) => r.blueprint)).toBe(true);
  });

  it('a mallet is carved at the workbench with a quality and costs only wood', () => {
    const s = newGame();
    s.unlocked.push('mallet');
    s.inv.wood = 2;
    expect(enqueue(s, 'mallet')).toBe(true);
    expect(runUntil(s, () => Object.keys(stock(s)).some((k) => k.startsWith('mallet')), 80)).toBe(true);
    expect(Object.keys(stock(s)).find((k) => k.startsWith('mallet'))).toMatch(/^mallet@\d$/);
    expect(s.inv.wood).toBe(1);
  });

  it('a bucket takes copper for the hoops and wood for the staves', () => {
    const s = newGame();
    s.unlocked.push('bucket');
    s.inv.wood = 3;
    s.inv.copper_ingot = 1;
    expect(enqueue(s, 'bucket')).toBe(true);
    expect(runUntil(s, () => Object.keys(stock(s)).some((k) => k.startsWith('bucket')), 120)).toBe(true);
    expect(s.inv.wood ?? 0).toBe(0);
    expect(s.inv.copper_ingot ?? 0).toBe(0);
  });
});
