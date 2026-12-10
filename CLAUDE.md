# Кузня — notes for Claude

Browser crafting/management game about a smithy, top-down view. Vite + TypeScript, Three.js 3D scene, React UI, Web Audio, Vitest.
No external assets: 3D models (from primitives), pixel icons and sounds are generated in code. Live: https://shorserj.github.io/kuznya/ (deploys on push to main).

Read this map first and open only the files the task needs. Do not read `package-lock.json` or `docs/demo.gif`.

## Commands

- `npm ci` — install (once per fresh clone)
- `npm test` — Vitest, all rule tests (`src/game/state.test.ts`), < 1 s
- `npx tsc -b` — type check (strict, `noUnusedLocals`, `noUnusedParameters`)
- `npm run build` — type check + production build (what CI runs, with `npm test`)
- `npm run dev` — dev server

## Code map

```
src/main.tsx              entry: mounts React, wires game events to sound
src/game/                 game rules, pure TS, no rendering (tests drive it directly)
  tree.ts                 «Дерево мастерства» data: TREE nodes (kind base/recipe/upgrade/soon, x/y from the centre, tier, after), goals (goalAt)
  process.ts              real-life process of each product («Техпроцесс» card), with notes where the game simplifies
  data.ts                 static content: items, recipes, shop prices, upgrades, stations, grid size, balance constants
  state/                  the game state and every rule that changes it; import from '../game/state'
    index.ts              public API (re-exports); helpers like add/log/takeAny stay internal
    types.ts              GameState, Worker, Job, Station, Order, Rot
    newgame.ts            newGame(), default layout, makeWorker
    inventory.ts          inventory keys (`item@quality`), stock (storages + chests), count, add/take, putInChest, event log
    rules.ts              formulas: mastery, quality, step time, unlock checks, xp
    workers.ts            worker stats (speed, smithing, carpentry 1..STAT_MAX), walkFactor/workFactor, wages (totalWage), HIRES
    traits.ts             TRAITS (strength/weakness lines, opposites) and the multipliers rules read (wage, walk, spoil, crack, xp, drafting)
    hiring.ts             candidates: rollCandidate/fillCandidates (new day), refreshCandidates («Обновить»), hireBlocker/hireCandidate
    helpers.ts            «Помощники»: chores (items/restock/smelt), callPorter (Job.porter), helperTrip (bring inputs to a smith; items trip in showcase.ts), setChore(s), loadOf, reach
    showcase.ts           «Окно выдачи» (pickup window, right wall): hasWindow/viaShowcase, orderTakes, leaveAtWindow, smithCarry, orderOnWay, carryToShowcase (chests -> window), handOverAtShowcase
    work.ts               what shared work a smith takes (Worker.work: all/orders/stock/research, takesJob) and which first (Worker.pick, byPreference)
    mood.ts               «Удовлетворённость»: fairWage (hiring asks the same), daily mood toward moodTarget, moodFactor on work time, leaving at 0, setWage
    levelup.ts            new levels: checkLevel (point per level, wage +WAGE_PER_LEVEL), «Стратегия повышения уровня» (Worker.levelUp), spendStatPoint
    bins.ts               resource storage window rules: BIN_KINDS (pallet/rack/crate), retype, room, restock (no debt)
    layout.ts             station footprints, stand spots, canPlace/build/move/remove, storage caps, giveChest (old saves)
    actions.ts            player actions: buy/sell/sellFromChest, enqueue/cancel/move/reassign jobs, unlock, upgrades, finishMinigame
    orders.ts             orders: accept/decline; planOrder queues a taken order's crafts (tagged orderId) and intermediates; deliverPiece, self-completion
    sim.ts                tick(): clock (stops at 19:00: endDay), wages, orders, runs each smith; startNextDay («Начать следующий день»)
    workday.ts            working day and rest: seats (seatSpot, seatCount), rest() walks to a seat, jobStarted/putJobBack at 19:00, offDuty, nextDayBlocker, comfort (restComfort, restMood)
    jobs.ts               smith work cycle: pick job -> fetch inputs -> work steps at booked station -> deliver
    activity.ts           carrying() and activity() text of a worker, coolingOnAir
    tree.ts               tree rules: isLearned/nodeState/nodeBlocker/learnNode/learnableCount; goal progress goalPiece/goalOrder
    save.ts               localStorage save/load + migrations of old saves
  movement.ts             walking on small cells (2×2 per tile): pathfinding, not walking through each other, giving way, idle spots
  minigame.ts             forging mini-game rules (hammer rhythm + heat)
  store.ts                React store around GameState: act(), useGame(); UI-only state (selected smith, build mode, open chest, pause, speed ×1-3 via advance()); autosave every 5 s
  events.ts               event bus (jobDone, coins, levelUp, ...) for sound/effects
  state.test.ts           all rule tests
src/scene3d/              the workshop scene (Three.js), the only view (the 2D Pixi scene was removed)
  Scene3D.ts              createScene3D(): renderer, orbit camera, lights, frame loop (calls tick()); App.tsx mounts it, no WebGL -> a notice
  stations3d.ts           station models in step with the state: rebuild on stock change, labels, forge lights
  edit3d.ts               pointer: ray onto the floor -> tile; click smiths and chests, build/move ghost
  models.ts               low-poly station models from primitives, shared materials
  storeModels.ts          3D ingot pallet and wood rack (stock piece by piece), chest
  restModels.ts           rest corner: benches, stool, armchair, bread basket, feast table; «скоро» pouf/sofa/banquet (soonModel); SEAT_Y/SEAT_Z
  room.ts                 floor, walls, window; the smith rig (limbs on pivots)
  smith3d.ts              smith animation: walk, turn, hammer, carried load, CSS2D label
  fx3d.ts                 sparks, smoke, dust motes (Points pools)
  strike.ts               onStrike/emitStrike: mini-game strikes -> sparks at the anvil
  palette.ts              PAL colours and seeded() PRNG shared by the models
src/ui/                   React
  App.tsx                 full-screen layout (top bar, scene, bottom dock), hotkeys (P pause, Q/E rotate, 1-6 sections, Esc)
  TopBar.tsx              top toolbar: pause/speed, clock, day | stats, coins, ideas (lightbulb), materials | bug report, help, settings
  TopMenus.tsx            drop-down panels of those buttons (stats, bug report link, help, settings: sound, restart)
  topIcons.ts             pixel icons of the toolbar
  ResourceBar.tsx         resource counters (Resource, Materials) used by the top bar
  PixelIcon.tsx           SVG pixel icons (resource strip, dock)
  materialIcons.ts        pixel icons of materials and the chest (pure data, also used by the scene for count tags) + iconSvg()
  ProcessCard.tsx         small ⚒ button beside a product (Работа, Развитие) and the «Техпроцесс» card it opens
  ItemInfo.tsx            ItemTile: framed item picture, hover tooltip (name, inputs), click opens «Информация о предмете»
  orderArt.ts             pixel icons of goods (ITEM_ICONS = goods + materials), customer portraits, customer lines (customerOf)
 Tooltip.tsx             TooltipLayer: the one hover hint for every `.has-tip[data-tip]`, fixed-position, kept inside the screen
  escape.ts               useEsc: Esc closes only the topmost card over the screen (process card, item info, order picker, worker info)
  QueuePanel.tsx          job queues (shared or per smith), bottom of the «Работа» window
  ForgeOverlay.tsx        mini-game window
  DayEndBanner.tsx        «День закончился» band with «Начать следующий день» (grey + «Часть работников ещё занята делом» while someone works)
  ChestWindow.tsx         a chest's contents (opened by clicking a chest in the scene), sell from it
  WorkerInfo.tsx          «Информация о работнике» (opened from a worker card): portrait, rename, level/xp, wage, stat rows with seconds per material, «Уволить»
  HelperChores.tsx        a helper's chores in that card (line + «Изменить» like a smith's work box) and the «Задачи помощника» window
  WorkerStatRow.tsx       stat rows of that card: «−»/«+» for free points, pips, speed or seconds per material, planned change in green
  Dropdown.tsx            the game's own drop-down (check mark on the chosen line, optional pixel icon per line; opens down, up only without room); use it instead of <select>
  TaskTypeWindow.tsx      «Изменить тип задачи», word for word as Ser's sample: 4 cards (для торговцев, для стоек, Разработка, Торговые маршруты greyed)
  WorkerCard.tsx          the worker card (level, specialty badge, portrait, name, stat pips) for workers and candidates
  HireWindow.tsx          «Нанять кузнеца»: three candidates with trait tiles, wage, price; «Обновить»; stat legend; TraitTile; «Предупреждение» when no seat is free
  traitIcons.ts           pixel icons of traits (TRAIT_ICONS)
  BinWindow.tsx           a resource storage's window (opened by clicking it): material type + «Изменить», count, buy 1/5/10
  panels/Dock.tsx         bottom icon dock (HEADINGS: window titles longer than the dock label); each icon opens its section in a window; one file per section: WorkTab, StoreTab, OrdersTab, BuildTab (Мастерская), GrowTab (Развитие = «Дерево мастерства»), WorkersTab (Работники)
  stationThumbs.ts        «Мастерская» tile pictures: each station's 3D model rendered once off screen into a data URL; smithPortrait()/smithFull() for worker cards and the info card
  treeArt.ts              «Дерево мастерства» pictures: nodeArt (small, on the node), nodeShot (big, info card; stationShot/smithFull renders or pixel icons)
  helperIcons.ts          pixel icons of a helper's chores (CHORE_ICONS)
  workerIcons.ts          pixel icons of «Работники»: dock button, stat icons, SPECIALTIES (badge per specialty), WORK_ICONS (work kinds), PICK_ICONS («Порядок создания»)
src/audio/sound.ts        synthesized sounds, mute flag
src/styles.css            all CSS
.github/workflows/deploy.yml  CI: npm ci, npm test, npm run build, deploy to Pages
```

Ideas (lightbulb) are `GameState.knowledge`: the currency of «Развитие». Smiths earn them with the «Инженерный чертёж» job
at the drafting table (a recipe with `output: null` and `ideas`), plus first crafts, orders and milestones.

«Дерево мастерства» (dock «Развитие», `panels/GrowTab.tsx`, Ser's sample): a radial graph of square nodes joined by curves,
«Кузня» in the centre (x 0, y 0 in `tree.ts` TREE grid steps) and four branches: left workers (hiring, helpers, rest), right
crafts (forging, knife, axe, barrel, casting, whetstone), up metals and raw (smelting, bellows, iron, steel, oil, miners,
lumberjacks), down workshop and trade (storages, chests, floors, orders, cashier, routes, drafting, scientists). It scrolls
both ways, drags like a map and opens centred on «Кузня»; the goal banner sits above it. Zoom (Ser: like PoE's
passive tree): the wheel zooms toward the cursor (native non-passive wheel listener), «−»/«+», «Всё дерево» fits it
(`ZOOM_MIN`..`ZOOM_MAX`); a sizer div takes the scaled size, the canvas inside is CSS-scaled. Our own nodes (Ser asked to copy
another game's tree; we keep our own). Node kinds: `base` (what the smithy has from the start:
forge, barrel, forging, drafting, orders, showcase, storages, chests, smiths, rest; always learned, shown so the player can read what
it gives), `recipe` (learned for ideas = RECIPES unlockCost via `unlock`), `upgrade` (bought for coins via `buyUpgrade`: bellows, helpers),
`soon` (planned: iron, steel, oil, casting, whetstone, hiring II, scientist, cashier, routes, storages II, second floor, miners, lumberjacks; greyed «скоро»).
A node needs all its `after` nodes learned (a test checks the recipes' own after/requires lie on that path). Learned nodes and
lines between learned nodes are green with a ✓; roman numerals = `tier`. Hover: «НАЗВАНИЕ – описание» + price/blocker. Click
opens the info card (title, `info` text, big picture from `treeArt.ts`, «Изучить» or «Изучено», ⚒ for recipes). The banner on
top is the current milestone (`GameState.goal` {i, n}, `goalAt(i)`: pieces of at least a quality, or orders done; reaching it pays
`ideas` and the next one starts, endless) and «Число навыков, которые можно разблокировать» = `learnableCount` (also the dock badge).
Unlocks still cost ideas (and coins for upgrades); milestones are one more source of ideas, so the old economy holds.

Storage: each material has its own storage (`bin`, 1 tile, +`BIN_CAP`). Ingots lie on a low pallet, wood on an iron rack,
ore/coal/tin in a crate; the picture shows the stock piece by piece and a small dark tag above (icon + number) shows how much
that storage holds (`layout.ts` binStock: storages of one material fill one after another). The only label over equipment:
Ser does not want name labels. The general storage (`storage`) is switched off by `GENERAL_STORAGE = false` in `data.ts`:
not buildable, not in new games, and `load()` turns an old save's one into bins on the same tiles (`replaceGeneralStorage`).
Set the flag to true to bring it back; its code is all still in place.

Storage window (`BinWindow.tsx`, rules in `state/bins.ts`): a storage switches its material only within its kind
(`BIN_KINDS`: ingots on a pallet, wood on a rack, ore/coal/tin in a crate), only to a material on sale or in stock, and only
when the old material still fits in its other storages (stock is pooled per material, so nothing is thrown away). The type
picker floats over the window. «Пополнить запасы» buys 1/5/10 at `SHOP` price, limited by this storage's free room
(`binRoom`); no debt: a button greys out when coins run short (price in red).

Finished goods (every item not in `MATERIALS`) live in chests, not in `s.inv`: station `chest` (1 tile, `CHEST_CAP` pieces of any
kind) keeps them in `Station.goods`. `s.inv` holds materials only; `stock(s)` merges both, and `count`/`add`/`takeAny` go through it,
so selling and orders take goods out of the chests on their own (`add` puts goods in the first chest with room, takes from the last).
A smith carries a finished piece to the nearest chest with room (`jobs.ts` dropFor -> finishJob putInChest). Goods room is shared:
`storageCap` for a good = chests × `CHEST_CAP`, and `hasRoom` counts all goods plus queued goods. A chest with goods, or the last one,
cannot be taken down. Clicking a chest or a resource storage (`edit3d.ts` chestUnder via `store.ts` opensWindow) sets `store.ts` openStore; `App.tsx` shows `ChestWindow` top right, `BinWindow` in the middle of the screen. New games have one chest (`DEFAULT_LAYOUT`); `load()` gives old saves one via `giveChest`.

Forged items go forge -> anvil -> (barrel) -> anvil -> workbench, as in a real copper/bronze smithy: `heat(n)` at the forge,
`forge()` on the anvil (quality decided), `cool` in the water barrel (`optional`; without a barrel the next step waits `AIR_COOL`
on air), `coldEdge()` cold hammering that work-hardens the edge (+1 grade, `HARDEN_CRACK` chance of −1). Copper and bronze are
not hardened by quenching: real quench and temper come with steel. Every step has a `label`; real-life text lives in `process.ts`.

«Мастерская» (`panels/BuildTab.tsx`) is laid out like a shop: a tall window on the right, six tabs (Инструменты, Магазин,
Декор, Освещение, Лестница, Работники; the middle four say «скоро»), a fixed-height hint box (a card with the chosen item's
picture, size and price while it is placed), then tiles grouped by trade (`GROUPS`: Обработка металла, Столярное дело, Разработка, Хранение with one tile per
material storage). A tile shows the station's own 3D model (`stationThumbs.ts`) and its price; unknown materials are greyed
with no price, unaffordable ones show the price in red. Hovering a tile shows a tooltip left of the panel (name, price,
description). A click starts placing it and the panel stays open: while it is open the scene's host shrinks beside it
(CSS `:has(.window-build)`; `Scene3D.ts` follows host size with a ResizeObserver).
Placement mode draws a white grid (solid tile lines, dashed
half-tile lines), the footprint and work tiles in green (red where it cannot go) and white arrows on the work tiles that
point the way the smith faces the station (`edit3d.ts`).
Tab «Работники» (`BuildTab.tsx` REST_GROUPS) sells the rest corner: «Места» (bench 50 +2 seats, stool 200 +1, bench with a back
400 +3, armchair 800 +1; pouf and sofa greyed «скоро») and «Еда и напитки» (bread basket 500, feast table 1000; banquet greyed).
Food is furniture only (Ser OK'd: there is no food resource), it adds comfort. A seat tile shows «+N» and a little person; the
tooltip adds «(Уровень комфорта: N)». The footer keeps «Переставить» and
«Разобрать» (the list of equipment replaces the tiles until «Назад к покупке»).

«Заказы торговцев» (`panels/OrdersTab.tsx`) shows `MAX_TAKEN_ORDERS` slots of one fixed height. A taken order is a row:
'!' for urgent (with its seconds left), customer portrait, parchment speech bubble, item tile with ready/needed count and one
status line under it (в работе / В работу / нет сырья / нет места / не умеем), an arrow, reward (coins + 1 idea), red × to give it up.
There is no «Отдать»: orders complete by themselves. `planOrder` tags each final craft with `Job.orderId`; when a smith
finishes it, `jobs.ts` finishJob calls `orders.ts` deliverPiece and the piece goes to that very order (`Order.delivered`),
never to another order of the same item; a piece below the order's quality, or whose order is gone, goes to a chest.
At `startOrder` (accepting, or «В работу») pieces already in the chests are handed over first (worst passing quality).
The order pays (coins, +1 idea) the moment `delivered` reaches `qty`. The tile shows delivered/qty. An empty slot says «Эта ячейка заказа пуста» with «Выбрать (N)», which opens the
Picker over the screen: the offers waiting for an answer, «Взять» or ×. Customer and words are derived from the order id
(`orderArt.ts` customerOf), so nothing new is saved. Hovering an item tile shows name, quality and inputs; clicking it opens
«Информация о предмете» (inputs → arrow → card with name, price, picture; an input that is made here, like an ingot, opens
its own recipe; ⚒ opens the process card).

«Работники» (`panels/WorkersTab.tsx`, 6th dock icon) is a centred window of fixed size: tab «Кузнец», a cards/list toggle,
five columns by the work a smith takes (`Worker.work`): «Все задачи», «Изготовление для торговцев», «Изготовление для
стоек» (for sale), «Разработка» (blueprints only), «Торговые маршруты» (greyed «скоро»); drag a card to another column to change it (`work.ts` setWorkMode), footer with the day's total wage, «Настройки» (disabled, later) and «Нанять».
A card: level badge top left, specialty badge top right (`workerIcons.ts` SPECIALTIES, only `smith` so far), portrait (the
scene's smith model, `stationThumbs.ts` smithPortrait, shirt from `palette.ts` shirtOf), name ribbon, pips for the three stats.
A click selects the smith in the scene and opens «Информация о работнике» (`WorkerInfo.tsx`, portalled into `.stage`,
centred over the window, Esc closes only it): full-height portrait (`smithFull`), name with a pencil to rename
(`actions.ts` renameWorker), level and an XP bar, wage, the three stats with pips; smithing/carpentry rows show one value per material
(copper, bronze ingots; wood): his average seconds per piece made of it (`rules.ts` materialTimes over statTime, smelting
left out), hover: «Кузнец придаёт форму слитку за N с.» (Ser's sample; many recipes must not crowd the row). Under it his traits (tile + line). The work box: his work line (`WORK_TEXT`) with its picture, «Изменить» opens
`TaskTypeWindow` («Изменить тип задачи», texts exactly as Ser's sample; «Все задачи» is not there, only its column); «Порядок создания» (`Worker.pick`, Ser's sample: none / dearest / cheapest /
hardest (level, then working time) / easiest / metal items / wooden items; work that makes no item is never «cheap» or «easy»).
Not built yet but shown greyed (Ser: show everything, disable what is not there): «Взять управление на себя»,
«Настройки», «Торговые маршруты».
Satisfaction (`state/mood.ts`, `Worker.mood` 0..100, the player has none): each new day (`sim.ts` payWages → dailyMood) a hired
smith's mood moves (at most `MOOD_STEP`) toward `moodTarget`: 65 at the fair wage (`fairWage`: stats, level, traits; the same
formula prices candidates), ±`MOOD_PER_COIN` per coin above/below; a day ending in debt costs everyone `MOOD_DEBT`. ≥70 «доволен»:
work ×0.9; <40 «недоволен»: ×1.15 (`rules.ts` stepTime × moodFactor); at 0 he leaves (fireWorker). The info card shows a face
(`workerIcons.ts` MOOD_ICONS) with a tip (fair wage, effect) and «−»/«+» on his wage (`setWage`); the «Работники» footer shows
the hired smiths' average face beside the total wage. A level-up raises fairWage by 3 but the wage only by `WAGE_PER_LEVEL`,
so a growing smith wants a raise.
Levels (`state/levelup.ts`): each new level gives a stat point and a hired smith +`WAGE_PER_LEVEL` a day. «Стратегия повышения
уровня» (`Worker.levelUp`): «Вручную» (points wait; in the info card «−»/«+» before each stat plan them, the pips and the
times show the change in green, «Подтвердить» spends them via `spendStatPoint`, «Сбросить» drops the plan), «Сначала самый
высокий навык» / «Все навыки в равной мере» (spent at once; ties go smithing, carpentry, speed), «Не повышать уровень» (the XP bar
stays full; switching the plan levels him up then).
Rules (`state/work.ts`): `planOrder` tags every job it queues, ingots included, with `Job.forOrder`; a blueprint (no output) is
taken only in «Все задачи» and «Разработка»; `jobs.ts` stepWorker
takes his own queue first, then shared jobs he `takesJob` (orders: forOrder set; stock: not set), sorted by `byPreference`
(stable, queue order among equals). A job he holds already he finishes whatever the mode. «Уволить» asks once more, then
`actions.ts` fireWorker: his job goes back to the shared queue from the start, inputs back to the stores (a finished piece
he carried goes to the chests), his personal queue becomes everyone's; the player cannot be fired. Stats change the rules (`state/workers.ts`): stat 2 (`STAT_BASE`) is the baseline;
speed ±10% walking per point (`movement.ts` advance), smithing −8% time per point at forge/anvil, carpentry at the workbench
(`rules.ts` stepTime takes the worker). Each smith has his own `wage` (player 0); `sim.ts` payWages pays `totalWage`.
Hiring (Ser's sample): «Нанять» pops a list of specialties above it (Кузнец (N) live; Помощник, Учёный, Кассир, Шахтёр,
Лесоруб greyed), Кузнец opens `HireWindow.tsx`: `GameState.candidates` holds `HIRE_SLOTS` people (null = hired from, refilled
on a new day in `sim.ts` payWages, or all three anew by «Обновить» for `HIRE_REFRESH_COST`). A candidate has level 1–2, stats
1–3, one or two traits (never a trait and its opposite), wage and price from his stats, level and traits (`hiring.ts`
rollCandidate). Traits (`state/traits.ts`): thrifty/greedy wage, swift/slow walking ×1.2/×0.8, steady spoils half as often,
careless cracks the edge twice as often, quick/slow learner xp ×1.25/×0.75, draftsman drafting ×0.75. The old
`buyUpgrade('apprentice')` (fixed `HIRES`) is kept for old saves' lookups and tests but no longer shown.
Working day (`state/workday.ts`, Ser's sample): a game day is 09:00–19:00 in `DAY_SECONDS` (120 s; `TopBar.tsx` clockText).
At 19:00 `sim.ts` endDay stops the clock (`s.dayOver`; orders and deadlines wait too). A job not begun (fetching, or materials
not yet in the fire: `jobStarted`) goes back to its queue with its materials (`putJobBack`); a begun piece is finished and put
in the chest. No new jobs after 19:00. A smith with no job, at any hour, walks to the nearest free seat and sits (`rest`,
`Worker.seat`, state `resting`; with no free seat he stands near the seats, also `resting`). `DayEndBanner.tsx` greys
«Начать следующий день» until everyone is `offDuty`; `startNextDay` jumps to 09:00 of the next day and pays wages (payWages
→ mood once). Seats (`STATION_DEFS` seats/comfort, `SEAT_KINDS`/`FOOD_KINDS`, `isSeat`/`isRestKind`) are one tile deep:
the seat fills the back half, the front half is the gap to sit (Ser's sample), so rest furniture has no work line
(`layout.ts` tilesOf front empty), seat tiles are walkable (`movement.ts` bodyTiles skips them, frontTiles counts them so
nobody idles there); `edit3d.ts` draws the green strip and arrows on that half; `smith3d.ts` sits him (legs forward, moved
onto the seat). Hiring needs a free seat (`hiring.ts` noSeatForHire, Ser: «Купите скамьи»); the last seats everyone needs
cannot be taken down. Comfort (`restComfort`: best seat + food, up to `COMFORT_MAX`) adds `MOOD_PER_COMFORT` per point to
`moodTarget`; fewer seats than workers costs `MOOD_NO_SEAT`. New games have one bench (`DEFAULT_LAYOUT`, left wall);
`load()` gives old saves benches with a seat for everyone (`giveBench`).
Helpers («Помощники», `state/helpers.ts`, Ser's sample text): the tree node is the upgrade `helpers` (coins; for Ser's
playtest `data.ts` HELPERS_OPEN = true makes `store.ts` learn it for free in every game via `openHelpers`); then «Нанять» →
«Помощник» opens `HireWindow` with `role="helper"` (`GameState.helperCandidates`, `candidatesOf`; `MAX_HELPERS` apart from the
`MAX_WORKERS` smiths, both need seats). `Worker.role` 'helper' (missing = smith), stats speed + `bag` («Размер сумки», units a trip,
`bagSize`; `ROLE_STATS` per role drives cards, info rows, level-ups, `fairWage` via `statValue` from `HELPER_WAGE`), helper traits only
(`HELPER_TRAITS`). Chores (`Worker.chores`, any mix, switches in `HelperChores.tsx`, or drag the card to a column of the
«Помощник» tab: «Все задачи», one chore, «Без задач»): `restock` — when a smith takes a job, `callPorter` sends the nearest free
helper (`Job.porter`, `Worker.task`, bag in `Worker.load`); the smith walks straight to the first station and waits (`awaitPorter`),
the helper brings a bagful a trip and hands it over beside him (`movement.ts` besideSpot); `items` — see «Окно выдачи» below; `smelt` — helpers take smelting jobs (`isSmelting`) and smiths
leave those to them. XP: `XP_PER_UNIT` per unit carried. No trips after 19:00; a trip whose job went back drops the bag back
(`dropTask`, also on firing). Ser's «Переноска слитков между хранилищами» is not needed: stock is pooled per material. Model: `room.ts`
smithModel(shirt, helper) — no apron or beard, felt cap, sack on the back, ochre `SHIRT_HELPER` (`palette.ts` shirtFor).
«Окно выдачи» (`state/showcase.ts`, station `showcase`, 2 tiles, `fixed` in `STATION_DEFS`: not sold, moved or taken down; Ser 2026-12-10):
the window in the right wall where traders get their orders, in every game from the start (`data.ts` SHOWCASE_SPOT x 13, rot 1;
old saves get it via `layout.ts` giveShowcase, which also pays back a counter bought in PR #64). All order handover happens there
(`hasWindow`). Without a helper on «Переноска изделий» a smith carries a piece an order takes straight to the window (`jobs.ts`
dropFor → `orderTakes`, finishJob → `leaveAtWindow`), and a free smith carries pieces that lay in the chests when the order was
taken (`smithCarry`, a `HelperTask` items with no bag limit). With such a helper (`viaShowcase`) smiths put every piece in a chest
and the helpers carry what taken orders wait for (`chestToEmpty`, worst passing quality first, a bagful) to the window
(`carryToShowcase`). A piece no order wants stays on the window (`Station.goods`, counted by `stock()`, sold first by `add(-n)`,
tag `stations3d.ts` syncTray; click opens `ChestWindow`). `planOrder` subtracts `orderOnWay` (pieces in chests, arms, window) so
nothing is made twice; «В работу»/accepting hands over what lies on the window (`handOverAtShowcase`). A save with no window (it did
not fit) works as before PR #64 (straight from the smith, `handOverStock` from chests). Model: `storeModels.ts` showcaseModel (a
piece of right wall with an open window, sill, shutters and awning outside; the room has no right wall of its own).
A helper's chores in his info card (`HelperChores.tsx`) look like a smith's work box (Ser): a line + «Изменить», which opens
«Задачи помощника» with a card per chore that switches it on or off.
Walking (`movement.ts`, Ser): a person takes one small cell, a quarter of a tile (the dashed half-tile lines of the placement
grid), so two pass each other in a one-tile aisle and idle smiths stand up to four to a tile. Positions stay in tile
coordinates (renderers unchanged); inside the file they become cell coordinates (`toCell`: cell c is centred at tile
x = (c - 0.5) / 2). A* runs on cells; equipment still blocks whole tiles. At a station or a seat a smith stands on the tile
centre and so takes all four of its cells; he walks to the nearest of them (`goalCell`) and slides the last quarter tile.
Idle spots and new hires get a cell centre. Jams: re-plan, ask an idle one to step aside, head-on yield, as before.
A helper reaching someone who stands where he goes takes a free cell beside him (`besideSpot`, `tileTaken`).
Planned next (Ser, 2026-12-10): settings, «Взять управление на себя», trade routes.

## Where each mechanic lives

| Mechanic | Rules (`src/game`) | UI / scene |
|---|---|---|
| Forging mini-game | `minigame.ts`; `rules.ts` needsMinigame/isMastered/scoreToQuality; `jobs.ts` sets `w.state='minigame'`; `actions.ts` finishMinigame | `ui/ForgeOverlay.tsx` (opened by `App.tsx`), `scene3d/strike.ts` strikes |
| Auto crafting, quality, xp, mastery | `rules.ts` stepTime/autoQuality/xpForNext; `jobs.ts` advanceStep/finishJob/gainXp | |
| Jobs and queues | `actions.ts` enqueue/cancelJob/moveJob/reassignJob/hasMaterials; `jobs.ts` stepWorker (fetch -> work -> deliver) | `panels/WorkTab.tsx`, `QueuePanel.tsx` |
| Orders | `sim.ts` updateOrders (offers, timers); `orders.ts` accept/decline/planOrder/startOrder/deliverPiece (Job.orderId, Order.delivered); numbers `ORDER_*`, `URGENT_*` in `data.ts` | `panels/OrdersTab.tsx` (slots, Picker), `ItemInfo.tsx`, `orderArt.ts`, Dock badge |
| Stations, workshop | `data.ts` STATION_DEFS, DEFAULT_LAYOUT; `layout.ts` build/move/remove/canPlace/storageCap | `panels/BuildTab.tsx` (TABS, GROUPS), `ui/stationThumbs.ts`, `scene3d/stations3d.ts` stationModel, `edit3d.ts` |
| Chests (finished goods) | `data.ts` CHEST_CAP, STATION_DEFS.chest; `inventory.ts` stock/isGood/putInChest; `layout.ts` storageCap/removeBlocker/giveChest; `jobs.ts` dropFor; `actions.ts` hasRoom/sellFromChest | `ChestWindow.tsx`, `store.ts` openStore; `storeModels.ts` chestModel |
| Storage window (type, restock) | `state/bins.ts` BIN_KINDS/retypeBin/retypeBlocker/binRoom/restockBin/restockBlocker | `ui/BinWindow.tsx`, `store.ts` openStore/opensWindow |
| Materials, storage caps | `data.ts` MATERIALS/STORAGE_CAP/BIN_CAP/GENERAL_STORAGE/STARTING_BINS; `rules.ts` knownMaterial; `layout.ts` storageCap/binStock/isStore/replaceGeneralStorage | `ResourceBar.tsx` (Materials), `materialIcons.ts`, `TopBar.tsx` |
| Storage pictures, count tags | `layout.ts` binStock | `storeModels.ts` + `stations3d.ts` (CSS2D `.tag3d`) |
| Coins, ideas (lightbulb) | `s.coins`, `s.knowledge`; ideas from `jobs.ts` finishJob (blueprint, first craft), `orders.ts` fulfill | `TopBar.tsx` |
| Water barrel, cold edge | `cool`/`harden` steps in knife/axe RECIPES; `rules.ts` skipsStep, stepTime (AIR_COOL); `jobs.ts` hardenEdge, coolingOnAir | `models.ts` barrelModel, steam in `Scene3D.ts` |
| Process card («Техпроцесс») | `process.ts` PROCESS; step `label`s in `data.ts` | `ui/ProcessCard.tsx` |
| Drafting table / blueprints | recipe `blueprint` (`output: null`, `ideas`) on station `drafting` | `models.ts` draftingModel |
| Development tree («Дерево мастерства»), milestones | `tree.ts` TREE/goalAt; `state/tree.ts`; `data.ts` RECIPES unlockCost/after/requires, UPGRADES; `rules.ts` canUnlock; `actions.ts` unlock/buyUpgrade; goal hooks in `jobs.ts` finishJob, `orders.ts` completeOrder | `panels/GrowTab.tsx`, `treeArt.ts`, `stationThumbs.ts` stationShot |
| Shop | `data.ts` SHOP, SHOP_AFTER; `rules.ts` canBuy; `actions.ts` buy/sell | `panels/StoreTab.tsx` |
| Pickup window («Окно выдачи») | `state/showcase.ts`; `jobs.ts` dropFor/finishJob, smithCarry in stepWorker; `orders.ts` planOrder/startOrder; `data.ts` STATION_DEFS.showcase (fixed), SHOWCASE_SPOT; `layout.ts` giveShowcase | `storeModels.ts` showcaseModel, `stations3d.ts`, `ChestWindow.tsx`, `OrdersTab.tsx` «несут к окну выдачи»; not in `BuildTab.tsx`, `edit3d.ts` cannot move it |
| Helpers: chores, hauling, smelting | `state/helpers.ts`; `jobs.ts` stepWorker (helperTrip, callPorter/awaitPorter); `inventory.ts` trays; `hiring.ts` role; `data.ts` MAX_HELPERS/HELPER_WAGE, UPGRADES helpers | `HelperChores.tsx`, `panels/WorkersTab.tsx` (tab «Помощник»), `HireWindow.tsx` role, `helperIcons.ts` CHORE_ICONS, `workerIcons.ts` SPECIALTIES.helper, `room.ts` smithModel helper, `stations3d.ts` syncTray |
| Workers: stats, wages, hiring, mood | `state/workers.ts` walkFactor/workFactor/totalWage; `state/traits.ts`; `state/levelup.ts`; `state/mood.ts`; `state/hiring.ts`; `state/work.ts`; `rules.ts` statTime/materialTimes; `data.ts` MAX_WORKERS/STAT_MAX/STAT_BASE/HIRE_*; `actions.ts` fireWorker/renameWorker | `panels/WorkersTab.tsx`, `WorkerCard.tsx`, `HireWindow.tsx`, `traitIcons.ts`, `WorkerInfo.tsx`, `TaskTypeWindow.tsx`, `Dropdown.tsx`, `workerIcons.ts`, `stationThumbs.ts` smithPortrait |
| Time, wages, speed, pause | `sim.ts` tick/payWages; `DAY_SECONDS`, `Worker.wage` | `store.ts` advance/speed/pause, `TopBar.tsx` |
| Working day, rest, seats, comfort | `state/workday.ts`; `sim.ts` endDay/startNextDay; `jobs.ts` stepWorker (rest, putJobBack); `data.ts` seats/comfort, WORK_*_HOUR; `hiring.ts` noSeatForHire; `mood.ts` moodTarget(w, rest) | `DayEndBanner.tsx`, `BuildTab.tsx` REST_GROUPS, `restModels.ts`, `smith3d.ts` sitting, `edit3d.ts` seat strip |
| Walking | `movement.ts` walkTo/giveWay/idleSpot (small cells: toCell/toTile) | |
| Save / migrations | `save.ts` load (all migrations inside `version === 1`), SAVE_KEY | `store.ts` autosave |
| Scene (3D) | | `scene3d/*`; material colours `models.ts` MAT_COLOR, palette `palette.ts` |
| Sound | `events.ts` GameEvent + emit() | `audio/sound.ts` playEvent, wired in `main.tsx` |
| Panels, hotkeys | | `panels/Dock.tsx` Section/ICONS/TITLES, `App.tsx` hotkeys, `TopMenus.tsx` |

## Recipes for common changes

Each also needs a test in `state.test.ts` and, if saved state changes, a migration (last recipe).

- **Add an item / material**: `data.ts` ItemId + ITEMS (+ SHOP, SHOP_AFTER; MATERIALS if it is stored raw). Colours for a raw
  material: `models.ts` MAT_COLOR; icon in `materialIcons.ts` (toolbar and storage tag).
- **Add a recipe**: one entry in `data.ts` RECIPES (inputs, steps: `heat(n)`, `forge(t, label)`, for blades `cool` + `coldEdge(t)`, each with a `label`; plus a `process.ts` entry, level, unlockCost, after/requires,
  `study`/`desc` for the tree). WorkTab, GrowTab and orders pick it up from RECIPES.
- **Add a job type that makes no item**: a recipe with `output: null` (see `blueprint`); its reward goes in `jobs.ts` finishJob.
  Anything else (not a recipe) means a new branch in `jobs.ts` stepWorker and `activity()`.
- **Add a station**: `data.ts` StationId (or StationKind if no recipe uses it) + STATION_DEFS (+ DEFAULT_LAYOUT);
  `panels/BuildTab.tsx` GROUPS (pick its trade) + a case in `ui/stationThumbs.ts`; 3D model in `models.ts` + case in
  `stations3d.ts` stationModel; smith pose / effects at it (steam, sparks) in `Scene3D.ts`/`smith3d.ts`; sound in `sound.ts` playEvent (jobDone by station).
  A station the smithy can do without: `optional: true` on its step, and `layout.ts` removeBlocker lets the last one go. Old saves: add it to `s.stations` in `load()` only if the game cannot go on without it.
- **Add an item that is not a material**: it is a good by itself (`isGood`): it goes to the chests, no storage to set up.
  Give it a pixel icon in `orderArt.ts` (ITEM_ICONS) and customer lines (LINES) if orders can ask for it (a test checks).
  Read goods with `stock(s)` or `count()`, never `s.inv` (it holds materials only).
- **Add a resource counter like coins/ideas**: GameState field in `types.ts` + `newgame.ts` + migration; `<Resource>` in `TopBar.tsx`
  with an icon in `ResourceBar.tsx` ICONS (materials: `materialIcons.ts`).
- **Add a panel**: component in `ui/panels/`, then in `Dock.tsx` the Section type, ICONS, TITLES and an `open === '<id>'` line in the
  window body. The hotkey comes free (`App.tsx` maps 1-N over SECTIONS); a custom size goes in `styles.css` `.window-<id>`.
- **Add a worker trait**: `state/traits.ts` TraitId + TRAITS (text, good, `not` for its opposite) and a multiplier read where
  the rule is; an icon in `ui/traitIcons.ts` TRAIT_ICONS. Candidates roll it on their own.
- **Add a helper chore**: `types.ts` Chore + `helpers.ts` CHORES/CHORE_NAMES/CHORE_TEXT and its trip in helperTrip
  (a `HelperTask` kind); an icon in `helperIcons.ts` CHORE_ICONS. The tab column and the info-card switch come by themselves.
- **Add a seat or rest furniture**: `data.ts` RestKind + STATION_DEFS (`seats` ≤ w, `comfort`) + SEAT_KINDS/FOOD_KINDS;
  model in `restModels.ts` restModel (seat at SEAT_Y, back half, facing +z). Thumbs, shop tile and placement come by themselves.
- **Add a skill to «Дерево мастерства»**: an entry in `tree.ts` TREE (a free x/y in its branch's direction, `after`, `desc` for the tooltip, `info` for the card;
  `kind: 'soon'` until it works, then `recipe`/`upgrade` pointing at RECIPES/UPGRADES); a picture in `ui/treeArt.ts` PICS.
- **Add a game event / sound**: type in `events.ts`, `emit()` in the rule, case in `sound.ts` playEvent.
- **Change the save format**: field in `types.ts`, default in `newgame.ts`, `??=` in `save.ts` load() inside `version === 1`
  (no version bump so far: bump `version` and SAVE_KEY only when a change cannot be migrated in place).

## Conventions

- Rules live in `src/game` and never touch Three.js, React or the DOM (except `save.ts`/`store.ts` for localStorage). UI calls rules via `act((s) => ...)`.
- Every rule change gets a test in `state.test.ts`. Randomness goes through the `rng` parameter so tests are deterministic.
- A new field in `GameState`/`Job`/`Worker`/`Station` needs a migration in `load()` for old saves (`??=` default).
- Hover hints in windows that redraw every tick: `className="has-tip" data-tip="…"` (`ui/Tooltip.tsx` draws it inside the screen), not `title`:
  the browser's title tooltip waits and drops out on each redraw (Ser noticed in «Нанять кузнеца»).
- No browser `<select>` in game windows (Ser: looks foreign): use `ui/Dropdown.tsx`.
- Player-facing text is Russian; code, comments and identifiers are English. Comments explain why, briefly.
- Setting: harsh, no magic, real metals only. Sandbox, no ending. Forging is hybrid: mini-game for unmastered recipes, automatic for mastered.
- Every new feature updates this file in the same PR: the code map, the mechanics table and, if it adds a new kind of change, a recipe.
  A short note on how the feature works goes under the map (like the forging note).
- Keep files under ~300 lines: when one grows past that, split it by topic like `state/`.

## Git and PRs

- Commit author is Ser only. No `Co-Authored-By`, `Claude-Session` or "Generated with Claude Code" lines in commits or PRs.
- PR titles and descriptions in Russian, describing the player-visible change.
- Finished PRs are merged right away (squash) without asking.
