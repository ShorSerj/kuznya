// Shapes of the saved game state. No logic here.

import type { ItemId, Quality, StationKind, UpgradeId, WallKind, FloorKind } from '../data';
import type { TraitId } from './traits';
import type { ForestItem } from '../forestMap';
import type { MineItem, MineOre } from '../mineMap';

export type Rng = () => number;

/**
 * 'waiting' = every station the next step needs is taken by other smiths.
 * 'resting' = no work for him (or the day is over) and he has sat down on a seat,
 * or stands by the seats when none is free (workday.ts).
 */
export type WorkerState = 'idle' | 'walking' | 'waiting' | 'working' | 'minigame' | 'resting';

/** A piece of equipment standing in the workshop. */
export interface Station {
  uid: number;
  kind: StationKind;
  /** Top-left tile of the footprint. */
  x: number;
  y: number;
  /** For a resource storage: the material it holds. */
  item?: ItemId;
  /**
   * For a chest: the finished goods in it (inventory keys, `item@quality`). On other stations: pieces
   * a smith left there for a helper to carry to a chest (helpers.ts).
   */
  goods?: Record<string, number>;
  /** For a resource storage or a chest: 2 for a level-2 one (holds twice as much); for a smelter: 2 = lined (upgrade `lining`); for a forge: 2 = with bellows (upgrade `bellows`). Missing is level 1. */
  lvl?: 2;
  /** For a lined smelter: melts done, every few give a bonus ingot. */
  melts?: number;
  /** Which side the smith stands on; missing means 0 (in front, below). */
  rot?: Rot;
}

/** Side of a station where its work tile is: 0 below, 1 left, 2 above, 3 right (clockwise). */
export type Rot = 0 | 1 | 2 | 3;

export interface WorkerStats {
  /** Walking speed. */
  speed: number;
  /** Work at the forge and the anvil. */
  smithing: number;
  /** Work at the workbench. */
  carpentry: number;
  /** Helpers only: «Размер сумки», units carried in one trip (helpers.ts). */
  bag?: number;
  /** Engineers only: «Исследование», how fast he draws (workers.ts draftTime). */
  research?: number;
  /** Engineers only: «Сотрудничество», the share added to his ideas while other engineers work too. */
  coop?: number;
  /** Woodcutters only: «Рубка», how fast he fells, saws and splits (forest.ts). */
  chop?: number;
  /** Woodcutters only: «Распил», seconds to saw a log. */
  saw?: number;
  /** Woodcutters only: «Выносливость», how long he works before he must sleep. */
  stamina?: number;
  /** Miners only: «Добыча», pickaxe blows to break a vein's load of rock (mine.ts). */
  dig?: number;
  /** Miners only: «Дробление», seconds to crush a load of rock into ore. */
  crush?: number;
}

/** What a worker is hired as: a smith makes things, a helper carries and smelts (helpers.ts). */
export type Role = 'smith' | 'helper' | 'engineer' | 'lumberjack' | 'miner';

/**
 * A helper's chores (any mix of them, set in his info card): carry finished pieces from the
 * stations to the chests, bring materials from the storages to a smith at his station, smelt ingots.
 */
export type Chore = 'items' | 'restock' | 'smelt';

/** What a helper is busy with: bringing a smith's materials, or clearing finished pieces off a station. */
export type HelperTask = { kind: 'restock'; jobId: number } | { kind: 'items'; uid: number };

export type WorkMode = 'all' | 'orders' | 'stock' | 'research';
export type PickOrder = 'none' | 'pricey' | 'cheap' | 'hard' | 'easy' | 'metal' | 'wood';
/** «Стратегия повышения уровня»: where a new level's stat point goes (levelup.ts). */
export type LevelUpPlan = 'manual' | 'highest' | 'even' | 'none';

/** Where a woodcutter is in his round (forest.ts). */
export type LumberPhase = 'toTree' | 'fell' | 'toSaw' | 'saw' | 'toBlock' | 'split' | 'toCart' | 'toBed';

/** The parts of the work he does («Рубить деревья», «Пилить брёвна», «Рубить древесину»). */
export type LumberTask = 'fell' | 'saw' | 'split';

/** A woodcutter's place and round in the forest; his x/y stay far off the forge floor. */
export interface Lumber {
  x: number;
  y: number;
  phase: LumberPhase | null;
  /** Seconds spent on the present part of the work. */
  t: number;
  /** The tree he fells (CUT_TREES id). */
  tree: number | null;
  /** What he holds: the felled log, billets from the sawhorse, firewood from the block. */
  carry: 'log' | 'billets' | 'firewood' | null;
  /** Which of the two places beside each thing he stands at. */
  slot: number;
  /** Stamina left, 0..maxEnergy (forest.ts); missing in old saves: full. */
  energy?: number;
  /** Missing: all three. */
  tasks?: LumberTask[];
  /** The piece of the clearing he walks to or works at (ForestItem uid). */
  at?: number;
}

/** Felled trees and the cart (forest.ts). */
export interface Forest {
  /** Firewood waiting in the cart for the next morning (it goes to the wood storage). */
  cart: number;
  /** Tree id -> the day it was felled; it grows back FOREST.regrowDays later. */
  felled: Record<number, number>;
  /** What stands on the clearing (forestMap.ts); missing in old saves: the starting four. */
  items?: ForestItem[];
  /** Felled logs lying by the sawhorse, waiting to be sawn. */
  logs?: number;
  /** Sawn billets by the block, waiting to be split. */
  billets?: number;
  /** Trees a woodcutter has taken and walks to or is felling. */
  taken: number[];
}

/** Where a miner is in his round (mine.ts). */
export type MinerPhase = 'toVein' | 'dig' | 'toSorter' | 'crush' | 'toCart' | 'toBed';

/** The parts of his work («Добывать руду», «Дробить породу»). */
export type MineTask = 'dig' | 'crush';

/** A miner's place and round in the mine; his x/y stay far off the forge floor. */
export interface Miner {
  x: number;
  y: number;
  phase: MinerPhase | null;
  /** Seconds spent on the present part of the work. */
  t: number;
  /** The vein he works (VEINS id). */
  vein: number | null;
  /** Ore of the load he digs or crushes. */
  ore: MineOre | null;
  /** What he holds: a load of broken rock, or crushed ore. */
  carry: 'rock' | 'ore' | null;
  slot: number;
  energy?: number;
  /** Missing: both. */
  tasks?: MineTask[];
  /** The ore he is told to dig; missing: auto (the one the smithy has least of). */
  target?: MineOre;
  /** The piece of the cave he walks to or works at (MineItem uid). */
  at?: number;
}

/** The ore cart and the worked veins (mine.ts). */
export interface Mine {
  /** Ore waiting in the cart for the next morning, by kind. */
  cart: Partial<Record<MineOre, number>>;
  /** Vein id -> the day it was worked out. */
  worked: Record<number, number>;
  /** Loads of broken rock by the crushing stone, waiting to be crushed. */
  rubble: Partial<Record<MineOre, number>>;
  /** Veins a miner has taken. */
  taken: number[];
  items: MineItem[];
}

export interface Worker {
  id: number;
  name: string;
  isPlayer: boolean;
  /** Missing in old saves: a smith. */
  role?: Role;
  /** Helpers: which chores he does. */
  chores?: Chore[];
  /** Helpers: the trip in progress. */
  task?: HelperTask | null;
  /** Helpers: what is in his bag (inventory keys). */
  load?: Record<string, number>;
  /** Woodcutters: place and round in the forest. */
  lj?: Lumber;
  /** Miners: place and round in the mine. */
  mn?: Miner;
  /** Engineers: the part of an idea earned but not paid out yet (the cooperation bonus is a fraction). */
  ideaPart?: number;
  level: number;
  xp: number;
  /** 1..STAT_MAX each; see workers.ts for what they change. */
  stats: WorkerStats;
  /** Coins a day; 0 for the player. */
  wage: number;
  /** Strengths and weaknesses (traits.ts); none for the player. */
  traits: TraitId[];
  /** Which shared work he takes (work.ts): everything, only for orders, only for sale. */
  work: WorkMode;
  /** Which shared job he picks first when several are ready. */
  pick: PickOrder;
  /** What happens on a new level: the point waits for the player, goes by itself, or he stays at his level. */
  levelUp: LevelUpPlan;
  /** Stat points earned on new levels and not spent yet. */
  points: number;
  /** «Удовлетворённость» 0..MOOD_MAX (mood.ts); the player's is not used. */
  mood: number;
  x: number;
  y: number;
  state: WorkerState;
  jobId: number | null;
  // Walking (transient, see movement.ts): the step in progress, the planned
  // route and its goal tile, time stuck, who is in the way, who asked us to
  // step aside, where we wait when idle.
  seg?: { x: number; y: number } | null;
  path?: { x: number; y: number }[];
  goal?: string;
  waitT?: number;
  blockedBy?: number | null;
  yieldFor?: number | null;
  idleAt?: { x: number; y: number } | null;
  pauseT?: number;
  detour?: { x: number; y: number }[];
  /** The seat he rests on or walks to (workday.ts): station and seat number. */
  seat?: { uid: number; i: number } | null;
}

export interface Job {
  id: number;
  recipeId: string;
  /** Player asked to forge by hand even though the recipe is mastered. */
  manual: boolean;
  /** Smith whose personal queue holds the job; null = any free smith. */
  assignee: number | null;
  workerId: number | null;
  stepIndex: number;
  progress: number;
  /** Quality decided at the forging step (mini-game or auto roll). */
  quality: Quality | null;
  spoiled: boolean;
  /** Station booked for the current step: no other smith may use it. */
  stationUid: number | null;
  /**
   * fetch: the smith walks to the stores and picks up the inputs;
   * work: steps at the stations; deliver: he carries the result back.
   */
  phase: JobPhase;
  /** Inputs the smith has already picked up and holds (inventory keys). */
  carried: Record<string, number>;
  /** Taken order this piece is made for: it goes straight to that customer, not to the chest. */
  orderId?: number | null;
  /** Taken order this job was queued for, intermediates (ingots) included: «only orders» smiths take these. */
  forOrder?: number | null;
  /** Helper bringing the inputs to the smith at his station; the smith does not walk to the stores himself. */
  porter?: number | null;
}

export type JobPhase = 'fetch' | 'work' | 'deliver';

export interface Order {
  id: number;
  item: ItemId;
  qty: number;
  minQuality: Quality;
  reward: number;
  /** Ideas paid on top of coins; absent or 0 = coins only. */
  ideas?: number;
  /** Urgent orders pay more but must be done by a deadline once taken. */
  urgent: boolean;
  /** Offers wait for the player's answer; only taken orders can be handed over. */
  accepted: boolean;
  /** Offer: when the customer stops waiting for an answer. Taken: the deadline (urgent only, else null). */
  expiresAt: number | null;
  /** Pieces already handed over; the order completes itself when it reaches qty. */
  delivered?: number;
}

export interface GameState {
  version: 1;
  time: number;
  coins: number;
  knowledge: number;
  /** Chosen at a new game: 'test' = everything open and rich (store.ts), 'normal' = real balance. */
  mode: 'test' | 'normal';
  /**
   * Materials in the storages. Key = item id, or `${itemId}@${quality}` for items with quality.
   * Finished goods are not here: they lie in chests (Station.goods); stock() merges both.
   */
  inv: Record<string, number>;
  unlocked: string[];
  upgrades: UpgradeId[];
  stations: Station[];
  /** Wall segments on block edges (state/walls.ts): edge key -> wall, door or window. */
  walls: Record<string, WallKind>;
  /** Floor coverings by block `i,j` (state/floors.ts), only the look. */
  floors: Record<string, FloorKind>;
  workers: Worker[];
  jobs: Job[];
  orders: Order[];
  /** Blueprint quality steps bought with ideas per recipe id (state/blueprints.ts). */
  blueprintLevel: Record<string, number>;
  /** Points to unlock new blueprints («Новый чертёж»): one at the start, one per skill learned. */
  bpPoints: number;
  /** Good crafts per recipe, drives mastery. */
  mastery: Record<string, number>;
  /** Items crafted at least once (first craft gives knowledge). */
  crafted: ItemId[];
  log: string[];
  nextId: number;
  paidDays: number;
  /** 19:00 came: the clock stands until the player starts the next day (workday.ts). */
  dayOver: boolean;
  nextOrderAt: number;
  /** «Дерево мастерства» milestone: which one (tree.ts goalAt) and progress toward it. */
  goal: { i: number; n: number };
  /** People asking for work: three slots, null where one was hired (refills next day or on «Обновить»). */
  candidates: (Candidate | null)[];
  /** The same for helpers, once «Помощники» is learned. */
  helperCandidates: (Candidate | null)[];
  /** The same for engineers. */
  engineerCandidates: (Candidate | null)[];
  /** The same for woodcutters, once «Лесорубы» is learned. */
  lumberCandidates: (Candidate | null)[];
  minerCandidates: (Candidate | null)[];
  /** The mine location: the ore cart and the worked veins. */
  mine: Mine;
  /** The forest location: the cart and the felled trees. */
  forest: Forest;
}

/** Someone who would come to work here: what he is like, what he asks a day and to sign on. */
export interface Candidate {
  name: string;
  /** Missing: a smith. */
  role?: Role;
  level: number;
  stats: WorkerStats;
  traits: TraitId[];
  wage: number;
  price: number;
}
