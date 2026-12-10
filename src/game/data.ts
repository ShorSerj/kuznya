// Static game data: items, stations, recipes, shop prices, upgrades.
// Numbers are first-pass placeholders, to be tuned by playtesting.

export type ItemId =
  | 'copper_ore'
  | 'iron_ore'
  | 'iron_bloom'
  | 'iron_bar'
  | 'tin'
  | 'coal'
  | 'wood'
  | 'copper_ingot'
  | 'bronze_ingot'
  | 'nails'
  | 'horseshoe'
  | 'knife'
  | 'axe'
  | 'hoe'
  | 'sickle'
  | 'chisel'
  | 'mallet'
  | 'wood_stool'
  | 'bucket'
  | 'pitchfork'
  | 'shovel'
  | 'casket';

export type StationId = 'forge' | 'smelter' | 'bloomery' | 'anvil' | 'workbench' | 'drafting' | 'storage' | 'barrel' | 'grindstone';

export interface ItemDef {
  id: ItemId;
  name: string;
  /** Base sell price at "Обычное" quality, coins. */
  price: number;
  /** Raw materials and ingots have no quality. */
  hasQuality: boolean;
}

export const ITEMS: Record<ItemId, ItemDef> = {
  copper_ore: { id: 'copper_ore', name: 'Медная руда', price: 1, hasQuality: false },
  tin: { id: 'tin', name: 'Олово', price: 3, hasQuality: false },
  iron_ore: { id: 'iron_ore', name: 'Железная руда', price: 2, hasQuality: false },
  iron_bloom: { id: 'iron_bloom', name: 'Железная крица', price: 14, hasQuality: false },
  iron_bar: { id: 'iron_bar', name: 'Железный прут', price: 10, hasQuality: false },
  coal: { id: 'coal', name: 'Уголь', price: 1, hasQuality: false },
  wood: { id: 'wood', name: 'Дерево', price: 1, hasQuality: false },
  copper_ingot: { id: 'copper_ingot', name: 'Медный слиток', price: 5, hasQuality: false },
  bronze_ingot: { id: 'bronze_ingot', name: 'Бронзовый слиток', price: 18, hasQuality: false },
  nails: { id: 'nails', name: 'Гвозди (10 шт.)', price: 8, hasQuality: true },
  horseshoe: { id: 'horseshoe', name: 'Подкова', price: 12, hasQuality: true },
  knife: { id: 'knife', name: 'Нож', price: 25, hasQuality: true },
  axe: { id: 'axe', name: 'Топор', price: 70, hasQuality: true },
  hoe: { id: 'hoe', name: 'Мотыга', price: 30, hasQuality: true },
  sickle: { id: 'sickle', name: 'Серп', price: 45, hasQuality: true },
  chisel: { id: 'chisel', name: 'Зубило', price: 40, hasQuality: true },
  // carpentry (wood only) and mixed goods: a wooden part and a forged one fitted together at the workbench
  mallet: { id: 'mallet', name: 'Киянка', price: 14, hasQuality: true },
  wood_stool: { id: 'wood_stool', name: 'Табурет', price: 30, hasQuality: true },
  bucket: { id: 'bucket', name: 'Ведро с медными обручами', price: 42, hasQuality: true },
  pitchfork: { id: 'pitchfork', name: 'Вилы', price: 80, hasQuality: true },
  shovel: { id: 'shovel', name: 'Лопата', price: 55, hasQuality: true },
  casket: { id: 'casket', name: 'Сундук с кованой отделкой', price: 95, hasQuality: true },
};

export const QUALITY_NAMES = ['Плохое', 'Обычное', 'Хорошее', 'Отличное', 'Шедевр'] as const;
export const QUALITY_PRICE = [0.6, 1, 1.3, 1.7, 2.5] as const;
export type Quality = 0 | 1 | 2 | 3 | 4;

/** Blueprint quality steps above «Обычное»; the price multiplier and ideas cost of each step. */
export const BP_MAX_LEVEL = 3;
export const BP_PRICE_MULT = [1, 1.15, 1.35, 1.6] as const;
export const BP_UPGRADE_COST = [4, 8, 16] as const;

/**
 * «Новый чертёж»: blueprints are unlocked with points. A point is given at the start and for every skill
 * learned in the mastery tree (a recipe or an upgrade); each blueprint costs BP_UNLOCK_COST.
 */
export const BP_POINTS_START = 1;
export const BP_POINTS_PER_SKILL = 1;
export const BP_UNLOCK_COST = 1;

/** Ideas one engineering blueprint gives. */
export const BLUEPRINT_IDEAS = 1;

export interface StepDef {
  station: StationId;
  /** Seconds of work at the station when done automatically. */
  time: number;
  /** The forging step: may become a mini-game. */
  forging?: boolean;
  /** Cooling the forged blank in the water barrel (optional: without one it cools on air, slower). */
  cool?: boolean;
  /** Cold hammering of the edge: work-hardens copper and bronze, may crack an overworked blade. */
  harden?: boolean;
  /** Sharpening on the grindstone: the finished edge is a grade higher (optional step). */
  sharpen?: boolean;
  /** The joiner's work that decides the quality of a piece made of wood alone (an automatic roll, never a mini-game). */
  shaping?: boolean;
  /** Skipped when the workshop has no such station (a smithy works without a barrel). */
  optional?: boolean;
  /** What the step is, for the process card. */
  label: string;
}

// Copper and bronze do not harden in water (only steel does): their edge is hardened by cold
// hammering. The water barrel only cools the hot piece fast, so the smith need not wait.
/** Cold hammering: one blade in this many is overworked, cracks and loses a grade. */
export const HARDEN_CRACK = 0.1;
/** Seconds a blank takes to cool on air when the workshop has no water barrel. */
export const AIR_COOL = 12;
const cool: StepDef = { station: 'barrel', time: 3, cool: true, optional: true, label: 'Остудить в бочке с водой' };
/** Before the anvil the blank is heated in the forge: cold metal cannot be forged. */
/** Sharpening: only where the smithy has a grindstone, otherwise the blade goes to the handle dull. */
const sharpen: StepDef = { station: 'grindstone', time: 6, sharpen: true, optional: true, label: 'Заточить на точильном камне' };
const heat = (time: number): StepDef => ({ station: 'forge', time, label: 'Нагреть заготовку в горне' });
const forge = (time: number, label: string): StepDef => ({ station: 'anvil', time, forging: true, label });
const coldEdge = (time: number): StepDef => ({ station: 'anvil', time, harden: true, label: 'Проковать лезвие холодным (наклёп)' });

export interface RecipeDef {
  id: string;
  name: string;
  /** null: the work makes no item (an engineering blueprint gives ideas instead). */
  output: ItemId | null;
  qty: number;
  /** Ideas (the lightbulb resource) the work gives when done. */
  ideas?: number;
  inputs: Partial<Record<ItemId, number>>;
  steps: StepDef[];
  /** Recipe difficulty, compared to the smith's forging skill. 0 = smelting, never a mini-game. */
  level: number;
  /** Ideas to unlock; 0 = known from the start. */
  unlockCost: number;
  /** Required upgrade, if any. */
  requires?: UpgradeId;
  /** Required recipe unlocked first, if any. */
  after?: string;
  /** What studying it gives, shown in the development tree. */
  desc?: string;
  /** Its name in the development tree when that differs from the product. */
  study?: string;
  /**
   * Not a skill of the tree: unlocked in «Новый чертёж» for a blueprint point, once the tree node `need` is learned.
   * unlockCost stays 0 (no ideas); the recipe is not known until unlocked.
   */
  blueprint?: { need: string };
}

export const RECIPES: RecipeDef[] = [
  {
    // a smith works out improvements on paper: his time turns into ideas for the development tree
    id: 'blueprint',
    name: 'Инженерный чертёж',
    output: null,
    qty: 0,
    ideas: BLUEPRINT_IDEAS,
    inputs: {},
    steps: [{ station: 'drafting', time: 40, label: 'Чертить' }],
    level: 0,
    unlockCost: 0,
  },
  {
    id: 'copper_ingot',
    name: 'Медный слиток',
    output: 'copper_ingot',
    qty: 1,
    inputs: { copper_ore: 2, coal: 1 },
    steps: [{ station: 'smelter', time: 10, label: 'Выплавить медь из руды в плавильне' }],
    level: 0,
    // a young smithy buys its ingots; smelting comes later
    unlockCost: 4,
    study: 'Плавка меди',
    desc: 'Плавильня: слитки из руды и угля вдвое дешевле покупных. Её можно будет поставить в «Мастерской», а торговец начнёт продавать руду и уголь.',
  },
  {
    id: 'nails',
    name: 'Гвозди',
    output: 'nails',
    qty: 1,
    inputs: { copper_ingot: 1 },
    steps: [heat(3), forge(8, 'Вытянуть пруток, оттянуть острие, высадить шляпку')],
    level: 1,
    unlockCost: 0,
  },
  {
    id: 'horseshoe',
    name: 'Подкова',
    output: 'horseshoe',
    qty: 1,
    inputs: { copper_ingot: 1 },
    steps: [heat(4), forge(15, 'Согнуть дугу, пробить отверстия под гвозди')],
    level: 1,
    unlockCost: 0,
  },
  {
    id: 'knife',
    name: 'Нож',
    output: 'knife',
    qty: 1,
    inputs: { copper_ingot: 1, wood: 1 },
    steps: [
      heat(4),
      forge(15, 'Вытянуть клинок и хвостовик'),
      cool,
      coldEdge(5),
      sharpen,
      { station: 'workbench', time: 10, label: 'Насадить рукоять' },
    ],
    level: 2,
    unlockCost: 3,
  },
  {
    id: 'bronze_ingot',
    name: 'Бронзовый слиток',
    output: 'bronze_ingot',
    qty: 1,
    inputs: { copper_ingot: 2, tin: 1 },
    steps: [{ station: 'smelter', time: 20, label: 'Сплавить медь с оловом в тигле' }],
    level: 0,
    unlockCost: 5,
    requires: 'bellows',
    after: 'copper_ingot',
    study: 'Плавка бронзы',
    desc: 'Сплав меди с оловом: дешевле покупной бронзы. Торговец начнёт продавать олово.',
  },
  {
    // bloomery iron: a spongy bloom of iron and slag, still to be forged into bars (later)
    id: 'iron_bloom',
    name: 'Железная крица',
    output: 'iron_bloom',
    qty: 1,
    inputs: { iron_ore: 3, coal: 2 },
    steps: [{ station: 'bloomery', time: 30, label: 'Выплавить крицу в сыродутной печи' }],
    level: 0,
    unlockCost: 8,
    requires: 'lining',
    after: 'bronze_ingot',
    study: 'Сыродутная печь',
    desc: 'Железная крица из руды и угля в сыродутной печи. Торговец начнёт продавать железную руду.',
  },
  {
    // the bloom is forged: heated in the forge, beaten on the anvil to drive the slag out (a material: no quality)
    id: 'iron_bar',
    name: 'Железный прут',
    output: 'iron_bar',
    qty: 2,
    inputs: { iron_bloom: 1 },
    steps: [heat(8), forge(14, 'Проковать крицу, выбивая шлак')],
    level: 1,
    unlockCost: 10,
    after: 'iron_bloom',
    study: 'Железо',
    desc: 'Из крицы в горне и на наковальне получаются плотные железные прутья.',
  },
  {
    id: 'axe',
    name: 'Топор',
    output: 'axe',
    qty: 1,
    inputs: { bronze_ingot: 2, wood: 1 },
    steps: [
      heat(6),
      forge(25, 'Пробить проух, оттянуть лезвие'),
      cool,
      coldEdge(7),
      sharpen,
      { station: 'workbench', time: 15, label: 'Насадить топорище' },
    ],
    level: 3,
    unlockCost: 5,
    after: 'knife',
  },
  {
    id: 'hoe',
    name: 'Мотыга',
    output: 'hoe',
    qty: 1,
    inputs: { copper_ingot: 2, wood: 1 },
    steps: [heat(4), forge(14, 'Расковать полотно, пробить проух под черенок'), { station: 'workbench', time: 10, label: 'Насадить черенок' }],
    level: 2,
    unlockCost: 0,
    blueprint: { need: 'forging' },
  },
  {
    id: 'sickle',
    name: 'Серп',
    output: 'sickle',
    qty: 1,
    inputs: { bronze_ingot: 1, wood: 1 },
    steps: [
      heat(4),
      forge(18, 'Выковать изогнутое полотно с тонким лезвием'),
      cool,
      coldEdge(5),
      sharpen,
      { station: 'workbench', time: 10, label: 'Насадить рукоять' },
    ],
    level: 3,
    unlockCost: 0,
    blueprint: { need: 'knife' },
  },
  {
    id: 'chisel',
    name: 'Зубило',
    output: 'chisel',
    qty: 1,
    inputs: { bronze_ingot: 1 },
    steps: [heat(4), forge(12, 'Вытянуть четырёхгранный стержень, оттянуть рабочий конец'), cool, coldEdge(5), sharpen],
    level: 3,
    unlockCost: 0,
    blueprint: { need: 'bronze' },
  },
  {
    id: 'mallet',
    name: 'Киянка',
    output: 'mallet',
    qty: 1,
    inputs: { wood: 1 },
    steps: [{ station: 'workbench', time: 12, shaping: true, label: 'Вытесать голову и рукоять из одного чурбака' }],
    level: 1,
    unlockCost: 0,
    blueprint: { need: 'smithy' },
  },
  {
    id: 'wood_stool',
    name: 'Табурет',
    output: 'wood_stool',
    qty: 1,
    inputs: { wood: 3 },
    steps: [
      { station: 'workbench', time: 14, shaping: true, label: 'Вытесать сиденье и три ножки' },
      { station: 'workbench', time: 10, label: 'Просверлить гнёзда и забить ножки с клиньями' },
    ],
    level: 2,
    unlockCost: 0,
    blueprint: { need: 'rest' },
  },
  {
    id: 'bucket',
    name: 'Ведро с медными обручами',
    output: 'bucket',
    qty: 1,
    inputs: { copper_ingot: 1, wood: 3 },
    steps: [
      heat(3),
      forge(8, 'Расковать полосу и согнуть в два обруча'),
      { station: 'workbench', time: 16, label: 'Подогнать клёпки по дну, надеть и осадить обручи' },
    ],
    level: 2,
    unlockCost: 0,
    blueprint: { need: 'barrel' },
  },
  {
    id: 'shovel',
    name: 'Лопата',
    output: 'shovel',
    qty: 1,
    inputs: { bronze_ingot: 1, wood: 1 },
    steps: [
      heat(4),
      forge(14, 'Расковать лист лопаты и загнуть втулку'),
      { station: 'workbench', time: 12, label: 'Насадить на черен и закрепить гвоздём' },
    ],
    level: 3,
    unlockCost: 0,
    blueprint: { need: 'axe' },
  },
  {
    id: 'pitchfork',
    name: 'Вилы',
    output: 'pitchfork',
    qty: 1,
    inputs: { bronze_ingot: 2, wood: 1 },
    steps: [
      heat(5),
      forge(20, 'Расковать три зубца и выгнуть втулку'),
      cool,
      { station: 'workbench', time: 12, label: 'Насадить на длинный черен' },
    ],
    level: 3,
    unlockCost: 0,
    blueprint: { need: 'bronze' },
  },
  {
    id: 'casket',
    name: 'Сундук с кованой отделкой',
    output: 'casket',
    qty: 1,
    inputs: { copper_ingot: 2, wood: 4 },
    steps: [
      heat(4),
      forge(16, 'Выковать петли, уголки и накладки'),
      { station: 'workbench', time: 24, label: 'Сколотить ящик с крышкой, прибить петли и накладки' },
    ],
    level: 3,
    unlockCost: 0,
    blueprint: { need: 'chest' },
  },
];

export const RECIPE_BY_ID: Record<string, RecipeDef> = Object.fromEntries(
  RECIPES.map((r) => [r.id, r]),
);

/** Merchant buy prices, coins per unit. */
export const SHOP: Partial<Record<ItemId, number>> = {
  copper_ingot: 6,
  bronze_ingot: 22,
  wood: 1,
  copper_ore: 1,
  coal: 1,
  tin: 4,
  iron_ore: 3,
};

/** Raw materials the merchant sells only once the smithy knows the recipe that uses them. */
export const SHOP_AFTER: Partial<Record<ItemId, string>> = {
  copper_ore: 'copper_ingot',
  coal: 'copper_ingot',
  tin: 'bronze_ingot',
  iron_ore: 'iron_bloom',
};

export type UpgradeId = 'bellows' | 'apprentice' | 'helpers' | 'engineers' | 'whetstone' | 'lumber' | 'mining' | 'mineTin' | 'mineCoal' | 'mineIron' | 'storage2' | 'lining' | 'hiring2';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  desc: string;
  cost: number;
  /** Recipe that must be known first, if any. */
  after?: string;
}

export const UPGRADES: UpgradeDef[] = [
  {
    id: 'bellows',
    name: 'Меха для горна',
    desc: 'Горн можно снабдить мехами (клик по горну): жарче, нагрев на 25% быстрее. Открывает выплавку бронзы.',
    cost: 100,
    after: 'copper_ingot',
  },
  {
    id: 'whetstone',
    name: 'Точильный камень',
    desc: 'Открывает точильный камень в «Мастерской»: заточенный нож или топор на ступень качества выше.',
    cost: 90,
    after: 'axe',
  },
  {
    id: 'helpers',
    name: 'Помощники',
    desc: 'Можно нанимать помощников: носят изделия и материалы, выплавляют слитки.',
    cost: 120,
  },
  {
    id: 'engineers',
    name: 'Инженеры',
    desc: 'Можно нанимать инженеров: они чертят за чертёжным столом и приносят идеи.',
    cost: 100,
  },
  {
    id: 'lumber',
    name: 'Лесорубы',
    desc: 'Открывает лес: лесорубы рубят деревья и каждый день привозят дрова в кузню.',
    cost: 150,
    after: 'axe',
  },
  {
    id: 'mining',
    name: 'Шахтёры',
    desc: 'Открывает шахту: шахтёры добывают медную руду и каждый день привозят её в кузню.',
    cost: 180,
    after: 'copper_ingot',
  },
  {
    id: 'mineTin',
    name: 'Оловянные жилы',
    desc: 'Шахтёры научатся находить и добывать олово для бронзы.',
    cost: 120,
  },
  {
    id: 'hiring2',
    name: 'Найм II',
    desc: 'В окне найма появляется четвёртый кандидат.',
    cost: 130,
  },
  {
    id: 'storage2',
    name: 'Хранилища II',
    desc: 'Открывает хранилища и сундуки 2 ур. (вмещают вдвое больше) и улучшение уже построенных.',
    cost: 150,
  },
  {
    id: 'lining',
    name: 'Огнеупорная обмазка',
    desc: 'Плавильни можно обмазать изнутри: плавка на 20% быстрее, а каждый четвёртый слиток выходит лишним.',
    cost: 100,
  },
  {
    id: 'mineCoal',
    name: 'Угольные пласты',
    desc: 'Шахтёры научатся добывать каменный уголь для плавки.',
    cost: 120,
  },
  {
    id: 'mineIron',
    name: 'Железная руда',
    desc: 'Шахтёры научатся добывать бурый железняк для сыродутного горна.',
    cost: 150,
  },
  {
    id: 'apprentice',
    name: 'Нанять подмастерье',
    desc: 'Работает сам по очереди заказов. Плата 5 монет в день.',
    cost: 100,
  },
];

/** Where workers rest («Места») and what they eat there («Еда и напитки»): no recipe uses them. */
export type RestKind = 'bench' | 'stool' | 'backbench' | 'armchair' | 'bread' | 'feast';
/** What can be built in the workshop. 'bin' is a storage for one resource, 'chest' holds finished goods. */
/** Light fixtures («Освещение»): they only light the room, nobody works at them. */
export type LightKind = 'candle' | 'torch' | 'lantern' | 'lamp' | 'candelabra';
export type StationKind = StationId | 'bin' | 'chest' | 'showcase' | RestKind | LightKind;

export interface StationDef {
  kind: StationKind;
  name: string;
  desc: string;
  /** Footprint width in tiles. */
  w: number;
  /** Footprint depth in tiles; 1 when missing (the big smelter is 2). */
  d?: number;
  cost: number;
  /** Rest furniture: how many workers sit on it. */
  seats?: number;
  /** Rest furniture and food: «Уровень комфорта», lifts the workers' mood (mood.ts). */
  comfort?: number;
  /** Light fixtures: how far the light reaches, in tiles (the 3D scene's lamp range). */
  light?: number;
  /** Built into the building (the pickup window): not bought, moved or taken down. */
  fixed?: boolean;
}

const REST_DESC = 'Здесь работники отдыхают в перерывах.';
const FOOD_DESC = 'Работники перекусывают в перерывах: им уютнее в кузне.';

export const STATION_DEFS: Record<StationKind, StationDef> = {
  forge: { kind: 'forge', name: 'Горн', desc: 'Нагрев металла перед ковкой.', w: 2, cost: 120 },
  smelter: {
    kind: 'smelter',
    name: 'Плавильня',
    desc: 'Большая глиняная печь выше человеческого роста: здесь выплавляют медь из руды с углём и сплавляют бронзу.',
    w: 2,
    d: 2,
    cost: 200,
  },
  bloomery: {
    kind: 'bloomery',
    name: 'Сыродутная печь',
    desc: 'Не путать с горном: это глиняная шахта с мехами, где из железной руды и угля выплавляют крицу (задача «Железная крица» в «Работе»). Клик по печи объяснит, что нужно.',
    w: 2,
    d: 2,
    cost: 260,
  },
  anvil: { kind: 'anvil', name: 'Наковальня', desc: 'Ковка изделий.', w: 1, cost: 80 },
  workbench: { kind: 'workbench', name: 'Верстак', desc: 'Рукояти и доводка.', w: 2, cost: 60 },
  drafting: {
    kind: 'drafting',
    name: 'Чертёжный стол',
    desc: 'Кузнец чертит инженерные чертежи и приносит идеи для развития.',
    w: 2,
    cost: 50,
  },
  barrel: {
    kind: 'barrel',
    name: 'Бочка с водой',
    desc: 'Горячий клинок остывает в воде за секунды, а не на воздухе: ножи и топоры делаются быстрее.',
    w: 1,
    cost: 40,
  },
  grindstone: {
    kind: 'grindstone',
    name: 'Точильный камень',
    desc: 'Каменный круг в деревянной раме с корытом воды. Кузнец доводит им лезвие ножа или топора: заточенное изделие на ступень качества выше. Без камня клинок идёт на рукоять тупым.',
    w: 1,
    cost: 70,
  },
  storage: {
    kind: 'storage',
    name: 'Склад',
    desc: 'Общий склад: по 20 каждого материала.',
    w: 3,
    cost: 60,
  },
  bin: {
    kind: 'bin',
    name: 'Склад под ресурс',
    desc: 'Хранит один материал: слитки на поддоне, дрова на железной стойке, руду, уголь и олово в большом ящике 3×3 клетки.',
    w: 1,
    cost: 40,
  },
  chest: {
    kind: 'chest',
    name: 'Сундук',
    desc: 'Кузнецы кладут сюда готовые изделия, отсюда их продают и отдают по заказам. Клик по сундуку покажет, что в нём.',
    w: 1,
    cost: 30,
  },
  showcase: {
    kind: 'showcase',
    name: 'Окно выдачи',
    desc: 'Окно в стене, через которое торговцы забирают заказанный товар. Без помощников кузнец сам несёт сюда изделие для заказа; с помощниками кладёт его в сундук, а помощники относят к окну.',
    w: 2,
    cost: 0,
    fixed: true,
  },
  bench: { kind: 'bench', name: 'Скамья для работников', desc: REST_DESC, w: 2, cost: 50, seats: 2, comfort: 0 },
  stool: { kind: 'stool', name: 'Табурет', desc: REST_DESC, w: 1, cost: 200, seats: 1, comfort: 1 },
  backbench: { kind: 'backbench', name: 'Скамья со спинкой', desc: REST_DESC, w: 3, cost: 400, seats: 3, comfort: 2 },
  armchair: { kind: 'armchair', name: 'Кресло с подушкой', desc: REST_DESC, w: 1, cost: 800, seats: 1, comfort: 3 },
  bread: { kind: 'bread', name: 'Корзина с хлебом', desc: FOOD_DESC, w: 1, cost: 500, comfort: 2 },
  feast: { kind: 'feast', name: 'Стол с угощением', desc: FOOD_DESC, w: 2, cost: 1000, comfort: 4 },
  candle: { kind: 'candle', name: 'Свеча на чурбаке', desc: 'Сальная свеча в железной плошке на дубовом чурбаке. Света немного, зато дёшево.', w: 1, cost: 60, light: 3 },
  torch: { kind: 'torch', name: 'Факел в стойке', desc: 'Смоляной факел в железной стойке: светит ярко, но дрожит и коптит.', w: 1, cost: 100, light: 4 },
  lantern: { kind: 'lantern', name: 'Фонарь на столбе', desc: 'Масляный фонарь висит на крюке деревянного столба: ровный свет сверху.', w: 1, cost: 120, light: 4 },
  lamp: { kind: 'lamp', name: 'Масляная лампа на стойке', desc: 'Глиняная лампа в медной чаше на высокой кованой стойке.', w: 1, cost: 180, light: 5 },
  candelabra: { kind: 'candelabra', name: 'Канделябр', desc: 'Кованый напольный канделябр на пять свечей: светлее всего в кузне, кроме горна.', w: 1, cost: 200, light: 6 },
};

/** Equipment that can be built only once the smithy knows this recipe. */
export const STATION_AFTER: Partial<Record<StationKind, string>> = { smelter: 'copper_ingot', bloomery: 'iron_bloom' };
/** Equipment that waits for a bought upgrade («Дерево мастерства»). */
export const STATION_UPGRADE: Partial<Record<StationKind, UpgradeId>> = { grindstone: 'whetstone' };

/** Seats in the order the «Места» tiles show them, then food. */
export const SEAT_KINDS: RestKind[] = ['bench', 'stool', 'backbench', 'armchair'];
export const FOOD_KINDS: RestKind[] = ['bread', 'feast'];
export const isSeat = (k: StationKind) => (STATION_DEFS[k].seats ?? 0) > 0;
export const isRestKind = (k: StationKind): k is RestKind => STATION_DEFS[k].comfort !== undefined;
/** Light fixtures in the order the «Освещение» tiles show them. */
export const LIGHT_KINDS: LightKind[] = ['candle', 'torch', 'lantern', 'lamp', 'candelabra'];
export const isLightKind = (k: StationKind): k is LightKind => STATION_DEFS[k].light !== undefined;
/** Furnishing (rest corner, lights): no work line in front, never needed, any number of them. */
export const isFurnishing = (k: StationKind) => isRestKind(k) || isLightKind(k);

/**
 * The general storage (all materials in one) is switched off: each material has its own
 * storage instead. Set true to bring it back: it can be built again, new games start with it
 * and old saves keep theirs.
 */
export const GENERAL_STORAGE = false;

/** Materials that have storage limits and can get their own storage. */
export const MATERIALS: ItemId[] = ['copper_ore', 'iron_ore', 'tin', 'coal', 'wood', 'copper_ingot', 'bronze_ingot', 'iron_bloom', 'iron_bar'];
/** How much of each material one general storage holds. */
export const STORAGE_CAP = 20;
/** How much one resource storage adds for its material. */
export const BIN_CAP = 30;
/** Level-2 storages (need the upgrade storage2): sturdier, hold twice as much, cost more. */
export const BIN_CAP_2 = 60;
export const CHEST_CAP_2 = 40;
export const STORE2_COST = { bin: 90, chest: 70 } as const;
/** Price of a storage or chest of the given level (level 1 is the STATION_DEFS price). */
export const storeCost = (kind: StationKind, lvl?: number) =>
  lvl === 2 && (kind === 'bin' || kind === 'chest') ? STORE2_COST[kind] : lvl === 2 && kind === 'smelter' ? STATION_DEFS.smelter.cost + LINING_PRICE : lvl === 2 && kind === 'forge' ? STATION_DEFS.forge.cost + BELLOWS_PRICE : STATION_DEFS[kind].cost;
/** A forge with bellows (upgrade `bellows`, Station.lvl = 2): extra price and the forging-step time factor. */
export const BELLOWS_PRICE = 80;
export const BELLOWS_SPEED = 0.75;
/** A lined smelter (upgrade `lining`, Station.lvl = 2): extra price, how much faster it smelts, and every Nth melt gives one more ingot. */
export const LINING_PRICE = 120;
export const LINING_SPEED = 0.8;
export const LINING_BONUS_EVERY = 4;
/** How many finished pieces (any kind, any quality) one chest holds. */
export const CHEST_CAP = 20;
/** Share of the price returned when equipment is taken down. */
export const REFUND = 0.5;

/** Ore, coal and tin lie in a big crate (Ser: 3x3 tiles); other storages take one tile. */
export const CRATE_ITEMS: ItemId[] = ['copper_ore', 'iron_ore', 'coal', 'tin'];
export const CRATE_SIZE = 3;

/** Materials a new smithy has a storage for: what it starts buying and forging. */
export const STARTING_BINS: ItemId[] = ['copper_ingot', 'bronze_ingot', 'wood'];

/** Where the pickup window («Окно выдачи») sits: in the right wall, facing into the room. */
export const SHOWCASE_SPOT = { kind: 'showcase' as const, x: 15, y: 2, rot: 1 as const };

/** Starting layout: top-left tile of each station (the starting hall: 16 x 8 tiles, rows 1..8). */
export const DEFAULT_LAYOUT: { kind: StationKind; x: number; y: number; item?: ItemId; rot?: 1 | 2 | 3 }[] = [
  { kind: 'forge', x: 2, y: 2 },
  { kind: 'anvil', x: 6, y: 3 },
  { kind: 'workbench', x: 10, y: 2 },
  ...(GENERAL_STORAGE
    ? [{ kind: 'storage' as const, x: 10, y: 6 }]
    : STARTING_BINS.map((item, i) => ({ kind: 'bin' as const, x: 10 + i, y: 6, item }))),
  { kind: 'drafting', x: 6, y: 7 },
  // finished goods go here, next to the material storages
  { kind: 'chest', x: 13, y: 6 },
  // workers sit here after work or while there is nothing to do
  { kind: 'bench', x: 0, y: 7, rot: 3 },
  // the pickup window in the right wall, from the start (Ser): traders get their orders here
  SHOWCASE_SPOT,
];

// The plot the smithy stands on, in «огромные клетки» (BLOCK x BLOCK tiles each): walls run along their edges,
// one wall segment is one edge (state/walls.ts). The hall can grow up to the whole plot. Row 0 is the street behind it.
export const BLOCK = 4;
export const PLOT_W = 7;
export const PLOT_H = 6;
export const GRID_W = PLOT_W * BLOCK;
export const GRID_H = PLOT_H * BLOCK + 1;
/** The hall of a new game (and of saves from before walls): blocks from the top-left corner of the plot. */
export const START_HALL = { w: 4, h: 2 };

export type WallKind = 'wall' | 'door' | 'window';
export interface WallDef {
  name: string;
  desc: string;
  cost: number;
}
/** «Строительство»: what one wall segment can be. Taking one down gives back REFUND of its price. */
export const WALL_DEFS: Record<WallKind, WallDef> = {
  wall: { name: 'Стена', desc: 'Глухая стена из камня под деревянным каркасом. Стенами огораживают новую часть кузни.', cost: 50 },
  door: { name: 'Стена с дверью', desc: 'Через дверь работники проходят между частями кузни.', cost: 80 },
  window: { name: 'Стена с окном', desc: 'Стена со стеклянным окном: работники через неё не проходят.', cost: 70 },
};
export const WALL_KINDS = Object.keys(WALL_DEFS) as WallKind[];

/** «Пол»: floor coverings laid on a whole block, only for the look. The «скоро» ones are shown greyed. */
export type FloorKind = 'planks' | 'dark_planks' | 'cobble' | 'flags' | 'tiles';
export type SoonFloor = 'checker' | 'slate' | 'basalt' | 'brick';
export const FLOOR_DEFS: Record<FloorKind, { name: string; desc: string; cost: number }> = {
  planks: { name: 'Дощатый пол', desc: 'Сосновые доски на лагах.', cost: 20 },
  dark_planks: { name: 'Тёмные доски', desc: 'Морёный дуб, тёмный и плотный.', cost: 35 },
  cobble: { name: 'Булыжник', desc: 'Речной камень, плотно уложенный в песок.', cost: 25 },
  flags: { name: 'Каменные плиты', desc: 'Тёсаные плиты из песчаника.', cost: 30 },
  tiles: { name: 'Светлая плитка', desc: 'Обожжённая глиняная плитка, светлая и ровная.', cost: 40 },
};
export const FLOOR_KINDS = Object.keys(FLOOR_DEFS) as FloorKind[];
export const SOON_FLOORS: { id: SoonFloor; name: string }[] = [
  { id: 'checker', name: 'Шахматная плитка' },
  { id: 'slate', name: 'Сланец' },
  { id: 'basalt', name: 'Базальтовые плиты' },
  { id: 'brick', name: 'Кирпичный пол' },
];
/**
 * One working day, 09:00 to 19:00, in real seconds. At its end the clock stops until every worker
 * has sat down and the player starts the next day (state/workday.ts).
 */
export const DAY_SECONDS = 600;
/** Day length against the old 120 s day: order timers below are written in old seconds and scaled by this. */
const DAY_SCALE = DAY_SECONDS / 120;
export const WORK_START_HOUR = 9;
export const WORK_END_HOUR = 19;
export const APPRENTICE_WAGE = 5;
/** Most smiths the workshop takes, the player included. */
export const MAX_WORKERS = 3;
/** Helpers are counted apart from the smiths. */
export const MAX_HELPERS = 3;
/** Engineers («Инженеры»: they draw at the drafting table for ideas) are counted apart too. */
export const MAX_ENGINEERS = 3;
/** An engineer's wage at the baseline (stats 2, level 1). */
export const ENGINEER_WAGE = 4;
/** Woodcutters («Лесорубы», the forest) are counted apart too, they live in the forest and need no bench. */
export const MAX_LUMBERJACKS = 2;
/** A woodcutter's wage at the baseline (stats 2, level 1). */
export const LUMBERJACK_WAGE = 4;
/** The forest (state/forest.ts): seconds at the baseline pace for each part of the work, firewood a tree gives, the cart's size. */
export const FOREST = {
  /** Axe blows to fell a tree and to split a log into firewood (fewer with «Рубка»), seconds a blow. */
  hitsTree: 12,
  hitsLog: 8,
  hit: 1.2,
  /** Seconds to saw a log at «Распил» 2; each point above saves a second. */
  saw: 10,
  yield: 3,
  cart: 40,
  regrowDays: 2,
  xpPerTree: 4,
  /** Seconds of work that cost one point of stamina, and seconds of sleep that give one back. */
  tire: 6,
  sleep: 1.5,
  /** Felled logs and billets waiting for the next stage stop the felling when they pile up this high. */
  buffer: 8,
};
/** Miners («Шахтёры», the mine) are counted apart too: they live underground and need no bench. */
export const MAX_MINERS = 2;
/** A miner's wage at the baseline (stats 2, level 1). */
export const MINER_WAGE = 5;
/** The mine (state/mine.ts): pickaxe blows to break a vein's load of rock, seconds a blow, seconds to crush it, ore a load gives, the ore cart's size. */
export const MINE = {
  hitsVein: 14,
  hit: 1.3,
  /** Seconds to crush a load at «Дробление» 2; each point above saves a second. */
  crush: 9,
  yield: 3,
  cart: 45,
  /** A worked-out face gives ore again (a new drift) after this many days. */
  regrowDays: 3,
  xpPerVein: 5,
  /** Seconds of work that cost one point of stamina, and seconds of sleep that give one back (the dark and the dust tire quicker). */
  tire: 5,
  sleep: 1.5,
  /** Loads of broken rock waiting at the crushing stone stop the digging when they pile up this high. */
  buffer: 6,
  /** Which ore a miner takes next is the one the smithy has least of, weighed by how much of it the recipes eat. */
  weight: { copper_ore: 1, tin: 0.5, coal: 0.7, iron_ore: 0.8 } as Record<'copper_ore' | 'tin' | 'coal' | 'iron_ore', number>,
};
/** Each point of «Сотрудничество» adds this share to the ideas when there are other engineers. */
export const COOP_PER_POINT = 0.1;
/** Forging mini-games. false (Ser, for now): every forging step is automatic and the «Вручную» button is hidden; the mini-game code stays. */
export const MINIGAMES = false;
/** «Тестовый режим» (chosen at a new game, kept in the save): everything learned, and these amounts topped up on every load. */
export const TEST_MODE_TOPUP = { coins: 100000, knowledge: 1000, bpPoints: 50 };
/** A helper's wage at the baseline (stats 2, level 1). */
export const HELPER_WAGE = 3;
/** Smith stats run 1..STAT_MAX; STAT_BASE is the one step times are written for. */
export const STAT_MAX = 5;
/** People asking for work at a time, and what «Обновить» costs to bring a new lot. */
export const HIRE_SLOTS = 3;
/** Candidates per role once «Найм II» is learned. */
export const HIRE_SLOTS_II = 4;
export const HIRE_REFRESH_COST = 15;
export const STAT_BASE = 2;
/** A hired smith asks this much more a day with each new level. */
export const WAGE_PER_LEVEL = 1;
/** A recipe counts as mastered after this many good crafts. */
export const MASTERY_CRAFTS = 5;
/** ...or when the smith's skill is this far above the recipe level. */
export const MASTERY_SKILL_GAP = 2;

// Orders: customers offer, the player takes or turns them down.
/** Seconds between customers. */
export const ORDER_EVERY = 12 * DAY_SCALE;
/** How long a customer waits for an answer to an offer. */
export const OFFER_TTL = 60 * DAY_SCALE;
/** Unanswered offers at once; no new customers beyond this. */
export const MAX_OFFERS = 4;
/** Taken orders at once. */
export const MAX_TAKEN_ORDERS = 5;
/** Order size at game start (pieces), min and max. */
export const ORDER_QTY_START = [4, 6] as const;
/** Both ends of the order size grow by one every this many game days... */
export const ORDER_QTY_DAYS_PER_STEP = 2;
/** ...up to these caps. */
export const ORDER_QTY_CAP = [20, 30] as const;
/** Min and max pieces of an order offered on this game day (0 = first). Reward scales with qty. */
export function orderQtyRange(day: number): [number, number] {
  const grow = Math.floor(Math.max(0, day) / ORDER_QTY_DAYS_PER_STEP);
  return [Math.min(ORDER_QTY_CAP[0], ORDER_QTY_START[0] + grow), Math.min(ORDER_QTY_CAP[1], ORDER_QTY_START[1] + grow)];
}
/** Share of orders that also pay ideas (rare, Ser 2026-12-10). */
export const ORDER_IDEAS_CHANCE = 0.15;
/** Ideas such an order pays: one per this many pieces, at least one. */
export const ORDER_IDEAS_PER_QTY = 4;
/** Share of orders that come with a deadline. */
export const URGENT_CHANCE = 0.35;
/** Urgent orders pay this much more. */
export const URGENT_BONUS = 1.6;
/** Seconds to finish an urgent order after taking it. */
export const URGENT_TTL = 150 * DAY_SCALE;
