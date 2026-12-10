// «Дерево мастерства»: what the smithy knows and can learn, drawn as a graph
// (ui/panels/GrowTab.tsx), and the milestones («цели») that pay ideas.
// Pure data; the rules are in state/tree.ts.

import type { UpgradeId } from './data';

/**
 * base: known from the start, shown so the player can read what it gives;
 * recipe: learned for ideas (RECIPES unlockCost); upgrade: bought for coins (UPGRADES);
 * soon: planned, greyed with «скоро».
 */
export type NodeKind = 'base' | 'recipe' | 'upgrade' | 'soon';

export interface TreeNode {
  id: string;
  kind: NodeKind;
  name: string;
  /** One line for the hover tooltip («НАЗВАНИЕ – описание»). */
  desc: string;
  /** The longer text of the info window. */
  info: string;
  /** Place on the graph: column (left to right) and row. */
  col: number;
  row: number;
  /** Roman numeral on the node: the step of a skill that has several. */
  tier?: number;
  /** Nodes it grows from; all of them must be learned first. */
  after: string[];
  /** recipe nodes: the recipe id; upgrade nodes: the upgrade id. */
  recipe?: string;
  upgrade?: UpgradeId;
}

export const TREE: TreeNode[] = [
  {
    id: 'smithy', kind: 'base', name: 'Кузня', col: 0, row: 3, after: [],
    desc: 'горн и наковальня: с них начинается ремесло.',
    info: 'Горн нагревает металл, на наковальне кузнец придаёт ему форму. Всё остальное мастерство растёт отсюда.',
  },
  // metal: forging and what comes after it
  {
    id: 'barrel', kind: 'base', name: 'Бочка с водой', col: 1, row: 0, after: ['smithy'],
    desc: 'горячий клинок остывает за секунды, а не на воздухе.',
    info: 'Медь и бронзу не закаливают водой: в бочке клинок просто быстро остывает, и кузнец сразу берётся за холодную проковку лезвия. Без бочки он ждёт, пока металл остынет на воздухе.',
  },
  {
    id: 'iron', kind: 'soon', name: 'Железо', col: 2, row: 0, after: ['barrel'],
    desc: 'кричное железо: прочнее меди, требует жаркого горна.',
    info: 'Железо плавят из руды в сыродутной печи и проковывают крицу. Из железа выйдут подковы и инструменты прочнее медных.',
  },
  {
    id: 'steel', kind: 'soon', name: 'Сталь', tier: 1, col: 3, row: 0, after: ['iron'],
    desc: 'науглероженное железо, которое можно закалить.',
    info: 'Сталь держит заточку лучше бронзы. В отличие от меди и бронзы её закаливают в воде или масле и затем отпускают.',
  },
  {
    id: 'oil', kind: 'soon', name: 'Закалка в масле', tier: 2, col: 4, row: 0, after: ['steel'],
    desc: 'мягче воды: стальной клинок реже трескается.',
    info: 'Масло охлаждает сталь медленнее воды, поэтому клинок реже идёт трещинами, а после отпуска становится прочным и упругим.',
  },
  {
    id: 'forging', kind: 'base', name: 'Ковка', col: 1, row: 1, after: ['smithy'],
    desc: 'гвозди и подковы из медного слитка.',
    info: 'Первое, что умеет кузня: гвозди и подковы. Пока рецепт не освоен, кузнец куёт сам (мини-игра), а освоенные изделия делает без вас.',
  },
  {
    id: 'knife', kind: 'recipe', recipe: 'knife', name: 'Нож', col: 2, row: 1, after: ['forging'],
    desc: 'медный клинок с деревянной рукоятью.',
    info: 'Клинок вытягивают из слитка, остужают, холодной проковкой упрочняют лезвие и на верстаке насаживают рукоять.',
  },
  {
    id: 'axe', kind: 'recipe', recipe: 'axe', name: 'Топор', col: 3, row: 1, after: ['knife'],
    desc: 'бронзовый топор с топорищем: дорогой заказ.',
    info: 'В бронзовой заготовке пробивают проух, оттягивают и проковывают лезвие, затем насаживают топорище. Самое дорогое изделие кузни.',
  },
  {
    id: 'casting', kind: 'soon', name: 'Литьё', col: 4, row: 1, after: ['axe'],
    desc: 'литейная форма: быстро и ровно, но качество ниже ковки.',
    info: 'Бронзу льют в форму почти готовым изделием и лишь доковывают лезвие. Литьё быстрее и стабильнее, ковка медленнее, но качественнее.',
  },
  // smelting
  {
    id: 'copper', kind: 'recipe', recipe: 'copper_ingot', name: 'Плавка меди', col: 1, row: 2, after: ['smithy'],
    desc: 'слитки из руды и угля вдвое дешевле покупных.',
    info: 'Медную руду с углём плавят в горне. Торговец начнёт продавать руду и уголь, и кузня перестанет зависеть от покупных слитков.',
  },
  {
    id: 'bellows', kind: 'upgrade', upgrade: 'bellows', name: 'Меха для горна', tier: 1, col: 2, row: 2, after: ['copper'],
    desc: 'горн жарче: плавка на 25% быстрее, открывает бронзу.',
    info: 'Кожаные меха дуют воздух в горн, и уголь горит жарче. Плавка идёт быстрее, а жара хватает, чтобы сплавить медь с оловом.',
  },
  {
    id: 'bronze', kind: 'recipe', recipe: 'bronze_ingot', name: 'Плавка бронзы', col: 3, row: 2, after: ['bellows'],
    desc: 'сплав меди с оловом дешевле покупной бронзы.',
    info: 'Медь и олово сплавляют в тигле. Торговец начнёт продавать олово, а топоры станут дешевле.',
  },
  {
    id: 'bellows2', kind: 'soon', name: 'Меха для горна', tier: 2, col: 4, row: 2, after: ['bronze'],
    desc: 'двойные меха: ещё жарче, для железа.',
    info: 'Двое мехов дуют по очереди, и воздух идёт без перерыва. Такой жар понадобится для железа.',
  },
  // the workshop's own work
  {
    id: 'drafting', kind: 'base', name: 'Чертёжный стол', col: 1, row: 3, after: ['smithy'],
    desc: 'инженерные чертежи приносят идеи.',
    info: 'За чертёжным столом кузнец чертит инженерные чертежи. Каждый чертёж приносит идею: на идеи изучают навыки этого дерева.',
  },
  {
    id: 'scientist', kind: 'soon', name: 'Учёные', col: 2, row: 3, after: ['drafting'],
    desc: 'работник, который только чертит и приносит больше идей.',
    info: 'Учёный не куёт, зато чертит быстрее кузнеца и приносит больше идей.',
  },
  {
    id: 'orders', kind: 'base', name: 'Заказы торговцев', col: 1, row: 4, after: ['smithy'],
    desc: 'торговцы заказывают изделия и платят монетами и идеей.',
    info: 'Торговцы приходят с заказами. Взятый заказ сам ставит в работу изделия и слитки, а готовые вещи уходят заказчику.',
  },
  {
    id: 'cashier', kind: 'soon', name: 'Кассир', col: 2, row: 4, after: ['orders'],
    desc: 'продаёт изделия из сундуков без вас.',
    info: 'Кассир сам продаёт готовые изделия торговцам и следит за ценой.',
  },
  {
    id: 'routes', kind: 'soon', name: 'Торговые маршруты', col: 3, row: 4, after: ['cashier'],
    desc: 'постоянные покупатели в других городах.',
    info: 'Кузнецы делают изделия для торговых маршрутов: караваны забирают их и платят без заказов.',
  },
  {
    id: 'storage', kind: 'base', name: 'Хранилища', tier: 1, col: 1, row: 5, after: ['smithy'],
    desc: 'у каждого материала своё место: поддон, стойка, ящик.',
    info: 'Слитки лежат на поддоне, дерево на железной стойке, руда, уголь и олово в ящике. В окне хранилища можно сменить материал и пополнить запас.',
  },
  {
    id: 'chest', kind: 'base', name: 'Сундуки', col: 2, row: 5, after: ['storage'],
    desc: 'готовые изделия лежат в сундуках.',
    info: 'Кузнец относит готовое изделие в ближайший сундук. Из сундуков изделия продают и отдают заказчикам.',
  },
  {
    id: 'storage2', kind: 'soon', name: 'Хранилища', tier: 2, col: 3, row: 5, after: ['chest'],
    desc: 'хранилища и сундуки вмещают больше.',
    info: 'Крепкие стеллажи и сундуки побольше: в каждое хранилище помещается больше материала, в сундук больше изделий.',
  },
  {
    id: 'workers', kind: 'base', name: 'Кузнецы', col: 1, row: 6, after: ['smithy'],
    desc: 'нанимайте кузнецов: у каждого свои навыки и черты.',
    info: 'Кузнецы берут задачи из очереди сами. У каждого свои навыки, черты, плата и удовлетворённость; с уровнем они растут.',
  },
  {
    id: 'rest', kind: 'base', name: 'Отдых', col: 2, row: 6, after: ['workers'],
    desc: 'скамьи и угощение: работники отдыхают и довольны.',
    info: 'После смены и без дела работники садятся на скамьи. Удобные места и еда поднимают удовлетворённость.',
  },
  {
    id: 'helpers', kind: 'soon', name: 'Помощники', col: 3, row: 6, after: ['rest'],
    desc: 'носят предметы и ресурсы, выплавляют слитки.',
    info: 'Помощники переносят предметы из сундуков, пополняют запасы сырья и выплавляют слитки. Кузнецам не приходится много ходить, и они экономят время.',
  },
  {
    id: 'miner', kind: 'soon', name: 'Шахтёры', col: 4, row: 6, after: ['helpers'],
    desc: 'своя руда без торговца.',
    info: 'Шахтёры добывают руду для кузни: не нужно покупать её у торговца.',
  },
  {
    id: 'lumber', kind: 'soon', name: 'Лесорубы', col: 4, row: 5, after: ['helpers'],
    desc: 'своё дерево для рукоятей и угля.',
    info: 'Лесорубы приносят дерево: на рукояти, топорища и уголь.',
  },
];

export const NODE_BY_ID: Record<string, TreeNode> = Object.fromEntries(TREE.map((n) => [n.id, n]));

/**
 * Milestones, one at a time: reaching one pays ideas and the next one starts.
 * quality: pieces made at least `min` quality; orders: orders completed.
 */
export interface Goal {
  kind: 'quality' | 'orders';
  min?: number;
  n: number;
  ideas: number;
}

const GOALS: Goal[] = [
  { kind: 'quality', min: 1, n: 10, ideas: 3 },
  { kind: 'orders', n: 3, ideas: 3 },
  { kind: 'quality', min: 2, n: 10, ideas: 4 },
  { kind: 'orders', n: 8, ideas: 4 },
  { kind: 'quality', min: 1, n: 30, ideas: 5 },
  { kind: 'quality', min: 3, n: 10, ideas: 6 },
];

/** The i-th milestone; past the list they go on, bigger each round (a sandbox has no end). */
export function goalAt(i: number): Goal {
  if (i < GOALS.length) return GOALS[i];
  const round = Math.floor((i - GOALS.length) / 2) + 1;
  return i % 2 === 0
    ? { kind: 'quality', min: 2, n: 20 + 10 * round, ideas: 6 + round }
    : { kind: 'orders', n: 10 + 5 * round, ideas: 6 + round };
}
