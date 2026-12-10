// «Дерево мастерства»: what the smithy knows and can learn, drawn as a graph
// (ui/panels/GrowTab.tsx), and the milestones («цели») that pay ideas.
// Pure data; the rules are in state/tree.ts.

import type { UpgradeId } from './data';
import { FURNACE_NODES } from './treeFurnaces';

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
  /**
   * Place on the radial graph, in grid steps from the centre node «Кузня»:
   * x < 0 left (workers), x > 0 right (crafts), y < 0 up (metals and raw), y > 0 down (workshop and trade).
   */
  x: number;
  y: number;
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
    id: 'smithy', kind: 'base', name: 'Кузня', x: 0, y: 0, after: [],
    desc: 'горн и наковальня: с них начинается ремесло.',
    info: 'Горн нагревает металл, на наковальне кузнец придаёт ему форму. Всё остальное мастерство растёт отсюда.',
  },
  // metal: forging and what comes after it
  {
    id: 'barrel', kind: 'base', name: 'Бочка с водой', x: 3, y: 1, after: ['forging'],
    desc: 'горячий клинок остывает за секунды, а не на воздухе.',
    info: 'Медь и бронзу не закаливают водой: в бочке клинок просто быстро остывает, и кузнец сразу берётся за холодную проковку лезвия. Без бочки он ждёт, пока металл остынет на воздухе.',
  },
  {
    id: 'iron', kind: 'soon', name: 'Железо', x: 0, y: -6, after: ['bellows2', 'bloomery'],
    desc: 'кричное железо: прочнее меди, требует жаркого горна.',
    info: 'Болотную руду промывают, обжигают на кострах и дробят, в лесу выжигают древесный уголь. В разогретый сыродутный горн слоями засыпают уголь и руду и часами качают мехами воздух. Железо не плавится, а собирается в пористую тестообразную крицу со шлаком. Раскалённую крицу тащат клещами и долго бьют тяжёлыми молотами, выжимая шлак, пока не выйдут плотные железные прутья. Из железа будут подковы и инструменты прочнее медных.',
  },
  {
    id: 'steel', kind: 'soon', name: 'Сталь', tier: 1, x: 1, y: -7, after: ['iron'],
    desc: 'науглероженное железо, которое можно закалить.',
    info: 'Сталь держит заточку лучше бронзы. В отличие от меди и бронзы её закаливают в воде или масле и затем отпускают.',
  },
  {
    id: 'oil', kind: 'soon', name: 'Закалка в масле', tier: 2, x: 2, y: -7, after: ['steel'],
    desc: 'мягче воды: стальной клинок реже трескается.',
    info: 'Масло охлаждает сталь медленнее воды, поэтому клинок реже идёт трещинами, а после отпуска становится прочным и упругим.',
  },
  {
    id: 'forging', kind: 'base', name: 'Ковка', x: 2, y: 0, after: ['smithy'],
    desc: 'гвозди и подковы из медного слитка.',
    info: 'Первое, что умеет кузня: гвозди и подковы. Пока рецепт не освоен, кузнец куёт сам (мини-игра), а освоенные изделия делает без вас.',
  },
  {
    id: 'knife', kind: 'recipe', recipe: 'knife', name: 'Нож', x: 3, y: 0, after: ['forging'],
    desc: 'медный клинок с деревянной рукоятью.',
    info: 'Клинок вытягивают из слитка, остужают, холодной проковкой упрочняют лезвие и на верстаке насаживают рукоять.',
  },
  {
    id: 'axe', kind: 'recipe', recipe: 'axe', name: 'Топор', x: 4, y: 0, after: ['knife'],
    desc: 'бронзовый топор с топорищем: дорогой заказ.',
    info: 'В бронзовой заготовке пробивают проух, оттягивают и проковывают лезвие, затем насаживают топорище. Самое дорогое изделие кузни.',
  },
  {
    id: 'casting', kind: 'soon', name: 'Литьё', x: 5, y: -1, after: ['axe'],
    desc: 'литейная форма: быстро и ровно, но качество ниже ковки.',
    info: 'Бронзу льют в форму почти готовым изделием и лишь доковывают лезвие. Литьё быстрее и стабильнее, ковка медленнее, но качественнее.',
  },
  // smelting
  {
    id: 'copper', kind: 'recipe', recipe: 'copper_ingot', name: 'Плавка меди', x: 0, y: -2, after: ['smithy'],
    desc: 'слитки из руды и угля вдвое дешевле покупных.',
    info: 'Медную руду с углём плавят в плавильне — глиняной печи, которую ставят в «Мастерской». Торговец начнёт продавать руду и уголь, и кузня перестанет зависеть от покупных слитков.',
  },
  {
    id: 'bellows', kind: 'upgrade', upgrade: 'bellows', name: 'Меха для горна', tier: 1, x: 0, y: -3, after: ['copper'],
    desc: 'горн жарче: плавка на 25% быстрее, открывает бронзу.',
    info: 'Кожаные меха дуют воздух в горн, и уголь горит жарче. Плавка идёт быстрее, а жара хватает, чтобы сплавить медь с оловом.',
  },
  {
    id: 'bronze', kind: 'recipe', recipe: 'bronze_ingot', name: 'Плавка бронзы', x: 0, y: -4, after: ['bellows'],
    desc: 'сплав меди с оловом дешевле покупной бронзы.',
    info: 'Медь и олово сплавляют в тигле. Торговец начнёт продавать олово, а топоры станут дешевле.',
  },
  {
    id: 'bellows2', kind: 'soon', name: 'Меха для горна', tier: 2, x: 0, y: -5, after: ['bronze'],
    desc: 'двойные меха: ещё жарче, для железа.',
    info: 'Двое мехов дуют по очереди, и воздух идёт без перерыва. Такой жар понадобится для железа.',
  },
  // the workshop's own work
  {
    id: 'drafting', kind: 'base', name: 'Чертёжный стол', x: 1, y: 2, after: ['smithy'],
    desc: 'инженерные чертежи приносят идеи.',
    info: 'За чертёжным столом кузнец чертит инженерные чертежи. Каждый чертёж приносит идею: на идеи изучают навыки этого дерева.',
  },
  {
    id: 'engineers', kind: 'upgrade', upgrade: 'engineers', name: 'Инженеры', x: 1, y: 3, after: ['drafting'],
    desc: 'работник, который только чертит и приносит идеи.',
    info: 'Инженер не куёт, зато весь день чертит за чертёжным столом и приносит идеи. Его можно нанять в окне «Работники».',
  },
  {
    id: 'orders', kind: 'base', name: 'Заказы торговцев', x: 0, y: 2, after: ['smithy'],
    desc: 'торговцы заказывают изделия и платят монетами и идеей.',
    info: 'Торговцы приходят с заказами. Взятый заказ сам ставит в работу изделия и слитки, а готовые вещи уходят заказчику.',
  },
  {
    id: 'showcase', kind: 'base', name: 'Окно выдачи', x: 0, y: 3, after: ['orders'],
    desc: 'окно в стене, где торговцы забирают заказанный товар.',
    info: 'Окно выдачи есть в кузне с самого начала, в правой стене. Без помощников кузнец сам несёт изделие для заказа к окну. С помощниками кузнец кладёт всё готовое в сундук, а помощники относят изделия для заказов к окну, где их забирают торговцы.',
  },
  {
    id: 'cashier', kind: 'soon', name: 'Кассир', x: 0, y: 4, after: ['showcase'],
    desc: 'продаёт изделия из сундуков без вас.',
    info: 'Кассир сам продаёт готовые изделия торговцам и следит за ценой.',
  },
  {
    id: 'routes', kind: 'soon', name: 'Торговые маршруты', x: 0, y: 5, after: ['cashier'],
    desc: 'постоянные покупатели в других городах.',
    info: 'Кузнецы делают изделия для торговых маршрутов: караваны забирают их и платят без заказов.',
  },
  {
    id: 'storage', kind: 'base', name: 'Хранилища', tier: 1, x: -1, y: 2, after: ['smithy'],
    desc: 'у каждого материала своё место: поддон, стойка, ящик.',
    info: 'Слитки лежат на поддоне, дерево на железной стойке, руда, уголь и олово в ящике. В окне хранилища можно сменить материал и пополнить запас.',
  },
  {
    id: 'chest', kind: 'base', name: 'Сундуки', x: -1, y: 3, after: ['storage'],
    desc: 'готовые изделия лежат в сундуках.',
    info: 'Кузнец относит готовое изделие в ближайший сундук. Из сундуков изделия продают и отдают заказчикам.',
  },
  {
    id: 'storage2', kind: 'upgrade', upgrade: 'storage2', name: 'Хранилища', tier: 2, x: -1, y: 4, after: ['chest'],
    desc: 'хранилища вмещают 60 шт., сундуки 40.',
    info: 'Крепкие стеллажи и сундуки побольше: в каждое хранилище помещается больше материала, в сундук больше изделий.',
  },
  {
    id: 'workers', kind: 'base', name: 'Кузнецы', x: -2, y: 0, after: ['smithy'],
    desc: 'нанимайте кузнецов: у каждого свои навыки и черты.',
    info: 'Кузнецы берут задачи из очереди сами. У каждого свои навыки, черты, плата и удовлетворённость; с уровнем они растут.',
  },
  {
    id: 'rest', kind: 'base', name: 'Отдых', x: -3, y: 1, after: ['workers'],
    desc: 'скамьи и угощение: работники отдыхают и довольны.',
    info: 'После смены и без дела работники садятся на скамьи. Удобные места и еда поднимают удовлетворённость.',
  },
  {
    id: 'helpers', kind: 'upgrade', upgrade: 'helpers', name: 'Помощники', x: -3, y: -1, after: ['workers'],
    desc: 'носят предметы и ресурсы, выплавляют слитки.',
    info: 'Помощники переносят предметы из сундуков, пополняют запасы сырья и выплавляют слитки. Кузнецам не приходится много ходить, и они экономят время.',
  },
  // mining branch (left, up): one ore at first, the others are learned
  {
    id: 'miner', kind: 'upgrade', upgrade: 'mining', name: 'Шахтёры', x: -4, y: -3, after: ['helpers', 'copper'],
    desc: 'открывает шахту: своя медная руда без торговца.',
    info: 'В левом нижнем углу открывается шахта. Сначала шахтёр умеет добывать только медную руду: он бьёт кайлой жилу, несёт породу к дробильному камню, дробит её и грузит руду в вагонетку; на рассвете вагонетка привозит руду в кузню. Другие жилы открываются в этой ветке дерева. Шахтёров нанимают в окне «Работники».',
  },
  {
    id: 'mineTin', kind: 'upgrade', upgrade: 'mineTin', name: 'Оловянные жилы', x: -5, y: -4, after: ['miner'],
    desc: 'шахтёры добывают олово для бронзы.',
    info: 'Олово лежит отдельными жилами. Теперь шахтёры находят их и привозят оловянную руду: олово нужно для плавки бронзы. Какую руду добывать, выбирают на карточке шахтёра.',
  },
  {
    id: 'mineCoal', kind: 'upgrade', upgrade: 'mineCoal', name: 'Угольные пласты', x: -4, y: -4, after: ['miner'],
    desc: 'шахтёры добывают каменный уголь.',
    info: 'Каменный уголь выходит пластами по краю пещеры. Шахтёры добывают его для плавки, и кузне не нужно покупать уголь у торговца.',
  },
  {
    id: 'mineIron', kind: 'soon', name: 'Железная руда', x: -4, y: -5, after: ['mineTin', 'mineCoal'],
    desc: 'шахтёры добывают бурый железняк.',
    info: 'Для железа нужна своя руда: бурый железняк. Когда кузня научится плавить железо, шахтёры начнут добывать и её.',
  },
  // forestry branch (left, down)
  {
    id: 'lumber', kind: 'upgrade', upgrade: 'lumber', name: 'Лесорубы', x: -5, y: 0, after: ['helpers', 'axe'],
    desc: 'открывает лес: свои дрова без торговца.',
    info: 'В левом нижнем углу открывается лес. Лесоруб валит деревья, пилит бревно на козлах, колет дрова на колоде и грузит их в телегу; на рассвете телега привозит дрова в кузню. Лесорубов нанимают в окне «Работники».',
  },
  {
    id: 'sawmill', kind: 'soon', name: 'Пилорама', x: -6, y: 1, after: ['lumber'],
    desc: 'доски и брус: заготовка быстрее.',
    info: 'Водяная пилорама пилит брёвна на доски и брус быстрее ручной пилы. Лесорубам не придётся пилить всё самим.',
  },
  {
    id: 'charcoal', kind: 'soon', name: 'Угольная яма', x: -5, y: 1, after: ['lumber'],
    desc: 'древесный уголь для железа.',
    info: 'Дрова складывают кучей, закрывают дёрном и дней пять томят без воздуха. Получается древесный уголь: для сыродутного горна нужен именно он.',
  },
  {
    id: 'hiring4', kind: 'soon', name: 'Найм', tier: 2, x: -3, y: 0, after: ['workers'],
    desc: 'четвёртый кандидат в окне найма.',
    info: 'О кузне идёт слава, и работу просят больше людей: в окне найма появляется четвёртый кандидат.',
  },
  {
    id: 'whetstone', kind: 'upgrade', upgrade: 'whetstone', name: 'Точильный камень', x: 5, y: 1, after: ['axe', 'barrel'],
    desc: 'заточенные клинки на ступень качества выше.',
    info: 'Вращающийся каменный круг с корытом воды: после холодной проковки кузнец доводит лезвие до остроты, и нож или топор продаётся дороже. Камень ставят в «Мастерской»; без него клинок идёт на рукоять тупым.',
  },
  {
    id: 'floor2', kind: 'soon', name: 'Второй этаж', x: -1, y: 5, after: ['storage2'],
    desc: 'лестница и второй этаж мастерской.',
    info: 'Над кузней надстраивают второй этаж: туда уходят хранилища и отдых, а внизу остаётся место для горнов.',
  },
  ...FURNACE_NODES,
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
