# Ideas and «Дерево мастерства»

Ideas currency, the radial development tree, milestones (goals).

Ideas (lightbulb) are `GameState.knowledge`: the currency of «Развитие». Smiths earn them with the «Инженерный чертёж» job
at the drafting table (a recipe with `output: null` and `ideas`), plus first crafts, orders and milestones.

«Дерево мастерства» (dock «Развитие», `panels/GrowTab.tsx`, Ser's sample): a radial graph of square nodes joined by curves,
«Кузня» in the centre (x 0, y 0 in `tree.ts` TREE grid steps) and four branches: left workers (hiring, helpers, rest), right
crafts (forging, knife, axe, barrel, casting), up metals and raw (smelting, bellows, iron, steel, oil, miners,
lumberjacks), down workshop and trade (storages, chests, floors, orders, cashier, routes, drafting, scientists). It scrolls
both ways, drags like a map and opens centred on «Кузня»; the goal banner sits above it. Zoom (Ser: like PoE's
passive tree): the wheel zooms toward the cursor (native non-passive wheel listener), «−»/«+», «Всё дерево» fits it
(`ZOOM_MIN`..`ZOOM_MAX`); a sizer div takes the scaled size, the canvas inside is CSS-scaled. Our own nodes (Ser asked to copy
another game's tree; we keep our own). Node kinds: `base` (what the smithy has from the start:
forge, barrel, forging, drafting, orders, showcase, storages, chests, smiths, rest; always learned, shown so the player can read what
it gives), `recipe` (learned for ideas = RECIPES unlockCost via `unlock`), `upgrade` (bought for coins via `buyUpgrade`: bellows, helpers, hiring II),
`soon` (planned: iron, steel, oil, casting, scientist, cashier, routes, second floor, lumberjacks; greyed «скоро»).
A node needs all its `after` nodes learned (a test checks the recipes' own after/requires lie on that path). Learned nodes and
lines between learned nodes are green with a ✓; roman numerals = `tier`. Hover: «НАЗВАНИЕ – описание» + price/blocker. Click
opens the info card (title, `info` text, big picture from `treeArt.ts`, «Изучить» or «Изучено», ⚒ for recipes). The banner on
top is the current milestone (`GameState.goal` {i, n}, `goalAt(i)`: pieces of at least a quality, or orders done; reaching it pays
`ideas` and the next one starts, endless) and «Число навыков, которые можно разблокировать» = `learnableCount` (also the dock badge).
Unlocks still cost ideas (and coins for upgrades); milestones are one more source of ideas, so the old economy holds.

Two raw-material branches on the left (Ser): mining, up from «Помощники» («Шахтёры» → «Оловянные жилы», «Угольные пласты» → «Железная руда» (`mineIron`, 150 coins); see mine.md), and forestry,
down-left («Лесорубы» → «Пилорама», «Угольная яма» soon).

Furnace line (Ser, «Огнеупорная обмазка» and «Сыродутный горн» work, the rest `soon`, `game/treeFurnaces.ts` FURNACE_NODES spread into TREE, icons in `ui/furnaceIcons.ts`):
up the left of the smelting column, x = -1: «Огнеупорная обмазка» → «Сыродутный горн» (recipe `iron_bloom`, after «Плавка бронзы» too; «Железо» still needs «Меха II») →
«Выпуск шлака» → «Ножные меха» → «Водяное колесо» → «Каталонский горн» / «Штюкофен» → «Блауофен» → «Доменная печь» →
«Кричный передел», «Горячее дутьё», «Коксовая плавка». Iron's process per Ser (in the «Железо» card; use it for the iron recipe
and `process.ts` when iron is made): wash, roast and crush bog ore, burn charcoal; charge coal and ore in layers into the hot
bloomery and blow for hours; iron does not melt but gathers as a porous bloom with slag; the hot bloom is hammered to squeeze
out slag into bars.

Test mode (`s.mode === 'test'`, see helpers.md «Режимы игры»): `store.ts` runs `openTree` on every load/new game, so every implemented node is learned for free; «скоро» nodes stay grey. Normal mode learns nodes for ideas/coins.
