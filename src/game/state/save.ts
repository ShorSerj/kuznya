// Saving to localStorage and loading old saves (with migrations).

import { defaultForestItems } from '../forestMap';
import { defaultMineItems } from '../mineMap';
import { APPRENTICE_WAGE, BP_POINTS_PER_SKILL, BP_POINTS_START, GENERAL_STORAGE, RECIPE_BY_ID } from '../data';
import { fillCandidates } from './hiring';
import { add } from './inventory';
import { fitCrates, giveBench, giveChest, giveShowcase, giveSmelter, replaceGeneralStorage } from './layout';
import { defaultStations, newGame } from './newgame';
import type { GameState } from './types';
import { giveWalls } from './walls';
import { rollTraits } from './traits';
import { HIRES, PLAYER_STATS } from './workers';

const SAVE_KEY = 'kuznya-save-v1';

export function save(s: GameState) {
  localStorage.setItem(SAVE_KEY, JSON.stringify(s));
}

export function load(): GameState {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const s = JSON.parse(raw) as GameState;
      if (s.version === 1) {
        // A mini-game in progress is not saved: restart that step.
        for (const w of s.workers) if (w.state === 'minigame') w.state = 'walking';
        // saves from before personal queues: everything goes to the shared one
        for (const j of s.jobs) j.assignee ??= j.manual ? s.workers.find((w) => w.isPlayer)!.id : null;
        // saves from before building: the old fixed layout, no bookings
        s.stations ??= defaultStations();
        // saves from before walls: the starting hall, two tiles wider, pickup window in the new right wall
        giveWalls(s);
        // saves from before floor coverings: bare ground
        s.floors ??= {};
        for (const j of s.jobs) j.stationUid ??= null;
        // saves from before carrying: queued jobs had their inputs taken already
        for (const j of s.jobs) {
          if (j.phase) continue;
          j.carried = {};
          if (j.workerId === null) {
            for (const [item, n] of Object.entries(RECIPE_BY_ID[j.recipeId].inputs)) add(s, item, n ?? 0);
            j.phase = 'fetch';
          } else j.phase = 'work';
        }
        // saves from before taking orders: every old order had a timer and was already taken
        for (const o of s.orders) {
          o.accepted ??= true;
          o.urgent ??= true;
          o.delivered ??= 0;
          o.ideas ??= 0;
        }
        // saves from before the two modes: the test mode they were played in
        s.mode ??= 'test';
        s.blueprintLevel ??= {};
        // saves from before «Новый чертёж»: the start point plus one for every skill already learned
        s.bpPoints ??= BP_POINTS_START + BP_POINTS_PER_SKILL * (s.upgrades.length + s.unlocked.filter((id) => RECIPE_BY_ID[id]?.unlockCost > 0).length);
        // saves from before blueprints: the drafting work is known from the start
        if (!s.unlocked.includes('blueprint')) s.unlocked.unshift('blueprint');
        // the oil upgrade is gone (copper and bronze are not quenched): its price comes back
        if ((s.upgrades as string[]).includes('oil')) {
          s.upgrades = s.upgrades.filter((u) => (u as string) !== 'oil');
          s.coins += 60;
        }
        // the general storage is switched off: it becomes storages for single materials
        if (!GENERAL_STORAGE) replaceGeneralStorage(s);
        // saves from before worker stats: the player and each hire get the stats a new game gives them
        for (const w of s.workers) {
          const hire = HIRES.find((h) => h.name === w.name);
          w.stats ??= { ...(w.isPlayer || !hire ? PLAYER_STATS : hire.stats) };
          w.wage ??= w.isPlayer ? 0 : APPRENTICE_WAGE;
          w.traits ??= [];
          // saves from before work assignment: everyone takes any work, no preference
          w.work ??= 'all';
          w.pick ??= 'none';
          // «Сначала срочные заказы» gave way to the seven choices of Ser's sample
          if ((w.pick as string) === 'urgent') w.pick = 'none';
          // saves from before stat points: new levels wait for the player
          w.levelUp ??= 'manual';
          w.points ??= 0;
          // saves from before «Удовлетворённость»: everyone starts content enough
          w.mood ??= 70;
          // saves from before helpers: everyone is a smith
          w.role ??= 'smith';
          // saves from before «two traits each»: everyone but the player is topped up to two
          if (!w.isPlayer && w.traits.length < 2) w.traits = rollTraits(w.role, Math.random, w.traits);
        }
        s.helperCandidates ??= [];
        s.engineerCandidates ??= [];
        // saves from before the forest
        s.lumberCandidates ??= [];
        s.forest ??= { cart: 0, felled: {}, taken: [] };
        s.forest.items ??= defaultForestItems();
        s.forest.logs ??= 0;
        s.forest.billets ??= 0;
        // saves from before the mine
        s.minerCandidates ??= [];
        s.mine ??= { cart: {}, worked: {}, rubble: {}, taken: [], items: defaultMineItems() };
        // saves from before staged mining: a smithy that already has the mine keeps every ore
        if (s.upgrades.includes('mining')) for (const u of ['mineTin', 'mineCoal'] as const) if (!s.upgrades.includes(u)) s.upgrades.push(u);
        // engineers hired before «Инженеры» became a tree node keep working
        if (s.workers.some((w) => w.role === 'engineer') && !s.upgrades.includes('engineers')) s.upgrades.push('engineers');
        // pieces a smith left on a station for a helper (PR #62) go to the chests: now smiths carry them there
        for (const st of s.stations) {
          if (st.kind === 'chest' || st.kind === 'showcase' || !st.goods) continue;
          const goods = st.goods;
          delete st.goods;
          for (const [k, n] of Object.entries(goods)) add(s, k, n);
        }
        // saves from before choosing whom to hire: three people ask for work
        if (!s.candidates) fillCandidates(s, Math.random);
        // ore, coal and tin crates grew to 3x3: the ones that no longer fit move
        fitCrates(s);
        // saves from before chests: one chest, and the finished goods go into it
        giveChest(s);
        // saves from before the working day: the day goes on, and benches with a seat for everyone
        s.dayOver ??= false;
        s.goal ??= { i: 0, n: 0 };
        giveBench(s);
        // saves from before the pickup window: it is in the right wall from the start
        giveShowcase(s);
        // saves from before bellows were a forge upgrade: every forge gets them if the skill was learned
        if (s.upgrades.includes('bellows')) for (const st of s.stations) if (st.kind === 'forge') st.lvl ??= 2;
        // saves from before the smelter: a smithy that smelted in the forge gets one
        giveSmelter(s);
        return s;
      }
    }
  } catch {
    // corrupt save: start fresh
  }
  return newGame();
}

export function resetSave() {
  localStorage.removeItem(SAVE_KEY);
}

