# Code map (full)

Every file with what it holds. CLAUDE.md has the short version; update both when files are added, moved or split.

```
src/main.tsx              entry: mounts React, wires game events to sound
src/game/                 game rules, pure TS, no rendering (tests drive it directly)
  tree.ts                 «Дерево мастерства» data: TREE nodes (kind base/recipe/upgrade/soon, x/y from the centre, tier, after), goals (goalAt)
  treeFurnaces.ts         furnace line of the tree (FURNACE_NODES; «Огнеупорная обмазка» and «Сыродутная печь» work, the rest «скоро»): smelter to blast furnace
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
    floors.ts             «Пол»: layFloor/removeFloor/floorBlocker, coverings by block (decor only)
    walls.ts              «Строительство»: wall segments on block edges (edge keys), hallOf (the whole plot), enclosedBlocks (walled part, for the look), inside/passable/reachable, place/remove walls and their blockers, the pickup window against a wall (showcaseFits), giveWalls (old saves)
    actions.ts            player actions: buy/sell/sellFromChest, enqueue/cancel/move/reassign jobs, unlock, upgrades, finishMinigame
    orders.ts             orders: accept/decline; planOrder queues a taken order's crafts (tagged orderId) and intermediates; deliverPiece, self-completion
    sim.ts                tick(): clock (stops at 19:00: endDay), wages, orders, runs each smith; startNextDay («Начать следующий день»)
    workday.ts            working day and rest: seats (seatSpot, seatCount), rest() walks to a seat, jobStarted/putJobBack at 19:00, offDuty, nextDayBlocker, comfort (restComfort, restMood)
    jobs.ts               smith work cycle: pick job -> fetch inputs -> work steps at booked station -> deliver
    activity.ts           carrying() and activity() text of a worker, coolingOnAir
    tree.ts               tree rules: isLearned/nodeState/nodeBlocker/learnNode/learnableCount; goal progress goalPiece/goalOrder
    forest.ts             the forest: a woodcutter's round (fell, saw, split, cart), startForestDay (cart -> wood storage, trees regrow), lumberActivity
    save.ts               localStorage save/load + migrations of old saves
  mineMap.ts              the mine's data: cave floor, veins, pieces (MINE_DEFS, default items, stand spots)
  state/mine.ts           the mine: a miner's round (vein, rock, crush, cart), startMineDay (cart -> ore crates), minerActivity
  state/mineBuild.ts      buy/move/remove pieces on the cave floor
  forestMap.ts            the forest's data: pieces on the clearing (FOREST_DEFS, default items, footprints, stand spots), tree positions
  state/forestBuild.ts    buy/move/remove pieces on the clearing (see above)
  movement.ts             walking on small cells (2×2 per tile): pathfinding, not walking through each other, giving way, idle spots
  minigame.ts             forging mini-game rules (hammer rhythm + heat)
  store.ts                React store around GameState: act(), useGame(); UI-only state (selected smith, build mode, open chest, pause, speed ×1-3 via advance()); autosave every 5 s
  events.ts               event bus (jobDone, coins, levelUp, ...) for sound/effects
  test/                   rule tests by area (progression, workshop, storage, walking, orders, workers, workday, helpers, engineers, smelter, bloomery); setup.ts: newGame/noWindow/run/runUntil/passDay
src/scene3d/              the workshop scene (Three.js), the only view (the 2D Pixi scene was removed)
  Scene3D.ts              createScene3D(): renderer, orbit camera, lights, frame loop (calls tick()); App.tsx mounts it, no WebGL -> a notice
  stations3d.ts           station models in step with the state: rebuild on stock change, labels, forge lights
  edit3d.ts               pointer: ray onto the floor -> tile; click smiths and chests, build/move ghost
  models.ts               low-poly station models from primitives (incl. grindstoneModel), shared materials
  bloomery.ts             bloomery model (iron bloom furnace)
  storeModels.ts          3D ingot pallet, wood rack, big 3x3 ore crate (stock piece by piece), chest
  storeModels2.ts         level-2 trim (steel, brass) for storages and chests
  lightModels.ts          «Освещение» fixtures: candle on a block, torch, lantern on a post, oil lamp, candelabrum; LIGHT_LOOK (flame height, colour, power, flicker)
  restModels.ts           rest corner: benches, stool, armchair, bread basket, feast table; «скоро» pouf/sofa/banquet (soonModel); SEAT_Y/SEAT_Z
  room.ts                 the smith rig (limbs on pivots)
  forest3d.ts             the forest location: own scene and camera (Forest3D), trees, the pieces on the clearing in step with the state, light of the hour
  forestModels.ts         pines, stumps, cart, bedroll, block, sawhorse, torch, campfire (forestPiece by kind)
  forestEdit3d.ts         pointer in the forest: tile under the ray, place/move/remove, grid and ghost
  mine3d.ts               the mine location: own scene (Mine3D), cave wall, veins, pieces and miners in step with the state
  mineModels.ts           veins, ore wagon, crushing stone, lantern, prop (minePiece by kind)
  mineEdit3d.ts           pointer in the mine: place/move/remove, grid and ghost
  miner3d.ts              the miner's figure and animation
  lumberjack3d.ts         the woodcutter's figure and animation
  walls3d.ts              Building3D: the plot's ground (hall flags, street cobbles) and wall pieces (wall, door ajar, window) and shared corner posts, rebuilt when walls change
  floorModels.ts          «Пол» coverings: floorPatch (one block as an instanced mesh), also the tile pictures
  wallEdit3d.ts           wall mode in the scene: edgeAt (block edge under the pointer), bold 4x4 block lines, WallGhost (green/red piece, red X to take down)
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
  panels/MineShop.tsx     «Мастерская шахты»: the mine's shop
  panels/ForestShop.tsx   «Мастерская леса»: the forest's shop (replaces the forge's tabs while in the forest)
  LocationBar.tsx         bottom-left icons (forest, mine), «В кузню» and the forest/mine card (cart, workers)
  ForgeWindow.tsx         a forge's window (click it in the scene): bellows upgrade
  BloomeryWindow.tsx      a bloomery's window: what it is, what it needs, queue a bloom
  SmelterWindow.tsx       a smelter's window (click it in the scene): fireclay lining upgrade
  ChestWindow.tsx         a chest's contents (opened by clicking a chest in the scene), sell from it
  UpgradeButton.tsx       arrow in storage/chest windows: upgrade to level 2
  WorkerInfo.tsx          «Информация о работнике» (opened from a worker card): portrait, rename, level/xp, wage, stat rows with seconds per material, «Уволить»
  HelperChores.tsx        a helper's chores in that card (line + «Изменить» like a smith's work box) and the «Задачи помощника» window
  WorkerStatRow.tsx       stat rows of that card: «−»/«+» for free points, pips, speed or seconds per material, planned change in green
  Dropdown.tsx            the game's own drop-down (check mark on the chosen line, optional pixel icon per line; opens down, up only without room); use it instead of <select>
  TaskTypeWindow.tsx      «Изменить тип задачи», word for word as Ser's sample: 4 cards (для торговцев, для стоек, Разработка, Торговые маршруты greyed)
  WorkerCard.tsx          the worker card (level, specialty badge, portrait, name, stat pips) for workers and candidates
  HireWindow.tsx          «Нанять кузнеца»: three candidates with trait tiles, wage, price; «Обновить»; stat legend; TraitTile; «Предупреждение» when no seat is free
  traitIcons.ts           pixel icons of traits (TRAIT_ICONS)
  BinWindow.tsx           a resource storage's window (opened by clicking it): material type + «Изменить», count, buy 1/5/10
  state/blueprints.ts     blueprint quality: upgradeBlueprint, blueprintPrice (ideas -> sale price)
  game/blueprints.ts      «Чертежи» catalogue: categories, cards, sorting; unlockCards (lists of «Новый чертёж», FUTURE_BLUEPRINTS)
  ui/UnlockBlueprint.tsx  «Разблокировать новый чертёж» window and the locked item card
  test/carpentry.test.ts  carpentry and mixed goods
  styles/blueprints.css   «Чертежи» window
  panels/Dock.tsx         bottom icon dock (HEADINGS: window titles longer than the dock label); each icon opens its section in a window; one file per section: WorkTab, StoreTab, OrdersTab, BuildTab (Мастерская; red side tabs: equipment / WallsTab «Строительство»), GrowTab (Развитие = «Дерево мастерства»), WorkersTab (Работники), BlueprintsTab (Чертежи)
  stationThumbs.ts        «Мастерская» tile pictures: each station's 3D model rendered once off screen into a data URL; smithPortrait()/smithFull() for worker cards and the info card
  treeArt.ts              «Дерево мастерства» pictures: nodeArt (small, on the node), nodeShot (big, info card; stationShot/smithFull renders or pixel icons)
  furnaceIcons.ts         pixel icons of the furnace line: FURNACE, SHAFT, BLAST, WATERWHEEL
  helperIcons.ts          pixel icons of a helper's chores (CHORE_ICONS)
  workerIcons.ts          pixel icons of «Работники»: dock button, stat icons, SPECIALTIES (badge per specialty), WORK_ICONS (work kinds), PICK_ICONS («Порядок создания»)
src/audio/sound.ts        synthesized sounds, mute flag
src/styles/*.css         CSS by area, imported in order by main.tsx (layout, toolbar, workshop, orders, workers, controls, tree)
.github/workflows/deploy.yml  CI: npm ci, npm test, npm run build, deploy to Pages
```
