# Where each mechanic lives

Rules file -> UI file per mechanic. Add a row for a new mechanic.

| Mechanic | Rules (`src/game`) | UI / scene |
|---|---|---|
| Forging mini-game (off: `MINIGAMES` in data.ts) | `minigame.ts`; `rules.ts` needsMinigame/isMastered/scoreToQuality; `jobs.ts` sets `w.state='minigame'`; `actions.ts` finishMinigame | `ui/ForgeOverlay.tsx` (opened by `App.tsx`), `scene3d/strike.ts` strikes |
| Auto crafting, quality, xp, mastery | `rules.ts` stepTime/xpForNext; `jobs.ts` advanceStep (quality = blueprint level)/finishJob/gainXp | |
| Jobs and queues | `actions.ts` enqueue/cancelJob/moveJob/reassignJob/hasMaterials; `jobs.ts` stepWorker (fetch -> work -> deliver) | `panels/WorkTab.tsx`, `QueuePanel.tsx` |
| Orders | `sim.ts` updateOrders (offers, timers); `orders.ts` accept/decline/planOrder/startOrder/deliverPiece (Job.orderId, Order.delivered); numbers `ORDER_*`, `URGENT_*` in `data.ts` | `panels/OrdersTab.tsx` (slots, Picker), `ItemInfo.tsx`, `orderArt.ts`, Dock badge |
| Stations, workshop | `data.ts` STATION_DEFS, DEFAULT_LAYOUT; `layout.ts` stationSize/footprint/build/move/remove/canPlace/storageCap | `panels/BuildTab.tsx` (TABS, GROUPS), `ui/stationThumbs.ts`, `scene3d/stations3d.ts` stationModel, `edit3d.ts` |
| Walls, building the hall | `data.ts` BLOCK, PLOT_W/H, START_HALL, WALL_DEFS; `state/walls.ts` | `panels/WallsTab.tsx`, `scene3d/walls3d.ts`, `wallEdit3d.ts`, `edit3d.ts` (mode `wall`) |
| Lighting («Освещение») | `data.ts` LightKind, LIGHT_KINDS, STATION_DEFS `light` (reach in tiles), isLightKind/isFurnishing; `layout.ts` tilesOf (no work line), removeBlocker | `BuildTab.tsx` tab «Освещение», `lightModels.ts` (LIGHT_LOOK), PointLight in `stations3d.ts`, flicker in `Scene3D.ts` |
| Chests (finished goods) | `data.ts` CHEST_CAP, STATION_DEFS.chest; `inventory.ts` stock/isGood/putInChest; `layout.ts` storageCap/removeBlocker/giveChest; `jobs.ts` dropFor; `actions.ts` hasRoom/sellFromChest | `ChestWindow.tsx`, `store.ts` openStore; `storeModels.ts` chestModel |
| Storage window (type, restock) | `state/bins.ts` BIN_KINDS/retypeBin/retypeBlocker/binRoom/restockBin/restockBlocker/refillPlan/refillBin | `ui/BinWindow.tsx`, `store.ts` openStore/opensWindow, `scene3d/edit3d.ts` (right-click refill) |
| Materials, storage caps | `data.ts` MATERIALS/STORAGE_CAP/BIN_CAP/GENERAL_STORAGE/STARTING_BINS/CRATE_ITEMS/CRATE_SIZE; `rules.ts` knownMaterial; `layout.ts` storageCap/binStock/isStore/replaceGeneralStorage | `ResourceBar.tsx` (Materials), `materialIcons.ts`, `TopBar.tsx` |
| Storage pictures, count tags | `layout.ts` binStock | `storeModels.ts` + `stations3d.ts` (CSS2D `.tag3d`) |
| Coins, ideas (lightbulb) | `s.coins`, `s.knowledge`; ideas from `jobs.ts` finishJob (blueprint, first craft), `orders.ts` fulfill | `TopBar.tsx` |
| Grindstone («Точильный камень») | `sharpen` step in knife/axe RECIPES (optional); upgrade `whetstone` (tree node, 90 coins) gates the station via `data.ts` STATION_UPGRADE / `layout.ts` canBuild; `jobs.ts` sharpenEdge | `models.ts` grindstoneModel, `sound.ts` playGrind |
| Game mode («Тестовый режим» / «Обычная игра») | `types.ts` mode, `newgame.ts`, `save.ts` (old saves = test); `data.ts` TEST_MODE_TOPUP; `store.ts` playtest() | `TopMenus.tsx` Settings, «Заново» buttons |
| Water barrel, cold edge | `cool`/`harden` steps in knife/axe RECIPES; `rules.ts` skipsStep, stepTime (AIR_COOL); `jobs.ts` hardenEdge, coolingOnAir | `models.ts` barrelModel, steam in `Scene3D.ts` |
| Process card («Техпроцесс») | `process.ts` PROCESS; step `label`s in `data.ts` | `ui/ProcessCard.tsx` |
| Blueprints («Чертежи») | `blueprints.ts` (categories, cards, sort), `state/blueprints.ts` (quality upgrade for ideas, price multiplier; unlock for points: `unlockBlueprint`, `s.bpPoints`); see `docs/features/blueprints.md` | `panels/BlueprintsTab.tsx`, `ItemInfo.tsx`, `UnlockBlueprint.tsx` |
| Smelter («Плавильня») | copper/bronze ingot steps on station `smelter`; `data.ts` STATION_AFTER; `layout.ts` canBuild/giveSmelter; `orders.ts` planOrder recipeFor | `BuildTab.tsx` locked tile, `models.ts` smelterModel, glow in `Scene3D.ts` |
| Drafting table / blueprints | recipe `blueprint` (`output: null`, `ideas`) on station `drafting` | `models.ts` draftingModel |
| Development tree («Дерево мастерства»), milestones | `tree.ts` TREE/goalAt; `state/tree.ts`; `data.ts` RECIPES unlockCost/after/requires, UPGRADES; `rules.ts` canUnlock; `actions.ts` unlock/buyUpgrade; goal hooks in `jobs.ts` finishJob, `orders.ts` completeOrder | `panels/GrowTab.tsx`, `treeArt.ts`, `stationThumbs.ts` stationShot |
| Shop | `data.ts` SHOP, SHOP_AFTER; `rules.ts` canBuy; `actions.ts` buy/sell | `panels/StoreTab.tsx` |
| Pickup window («Окно выдачи») | `state/showcase.ts`; `jobs.ts` dropFor/finishJob, smithCarry in stepWorker; `orders.ts` planOrder/startOrder; `data.ts` STATION_DEFS.showcase (fixed), SHOWCASE_SPOT; `layout.ts` giveShowcase | `storeModels.ts` showcaseModel, `stations3d.ts`, `ChestWindow.tsx`, `OrdersTab.tsx` «несут к окну выдачи»; not in `BuildTab.tsx`, `edit3d.ts` cannot move it |
| Engineers: draw blueprints for ideas | `workers.ts` (ENGINEER_STATS, ideasPerDay, coopBonus, workFactor), `jobs.ts` (own blueprint via enqueue, ideasFor), `hiring.ts` role, `data.ts` MAX_ENGINEERS/ENGINEER_WAGE/COOP_PER_POINT | `panels/WorkersTab.tsx` (tab «Инженер»), `WorkerStatRow.tsx` (research, coop rows), `workerIcons.ts` SPECIALTIES.engineer, `palette.ts` SHIRT_ENGINEER |
| Helpers: chores, hauling, smelting | `state/helpers.ts`; `jobs.ts` stepWorker (helperTrip, callPorter/awaitPorter); `inventory.ts` trays; `hiring.ts` role; `data.ts` MAX_HELPERS/HELPER_WAGE, UPGRADES helpers | `HelperChores.tsx`, `panels/WorkersTab.tsx` (tab «Помощник»), `HireWindow.tsx` role, `helperIcons.ts` CHORE_ICONS, `workerIcons.ts` SPECIALTIES.helper, `room.ts` smithModel helper, `stations3d.ts` syncTray |
| Workers: stats, wages, hiring, mood | `state/workers.ts` walkFactor/workFactor/totalWage; `state/traits.ts`; `state/levelup.ts`; `state/mood.ts`; `state/hiring.ts`; `state/work.ts`; `rules.ts` statTime/materialTimes; `data.ts` MAX_WORKERS/STAT_MAX/STAT_BASE/HIRE_*; `actions.ts` fireWorker/renameWorker | `panels/WorkersTab.tsx`, `WorkerCard.tsx`, `HireWindow.tsx`, `traitIcons.ts`, `WorkerInfo.tsx`, `TaskTypeWindow.tsx`, `Dropdown.tsx`, `workerIcons.ts`, `stationThumbs.ts` smithPortrait |
| Time, wages, speed, pause | `sim.ts` tick/payWages; `DAY_SECONDS`, `Worker.wage` | `store.ts` advance/speed/pause, `TopBar.tsx` |
| Working day, rest, seats, comfort | `state/workday.ts`; `sim.ts` endDay/startNextDay; `jobs.ts` stepWorker (rest, putJobBack); `data.ts` seats/comfort, WORK_*_HOUR; `hiring.ts` noSeatForHire; `mood.ts` moodTarget(w, rest) | `DayEndBanner.tsx`, `BuildTab.tsx` REST_GROUPS, `restModels.ts`, `smith3d.ts` sitting, `edit3d.ts` seat strip |
| Forest, woodcutters («Лесорубы») | `forestMap.ts` (pieces, trees), `state/forest.ts` stepLumberjack/startForestDay, `state/forestBuild.ts` (building on the clearing), `Worker.lj`, `GameState.forest`; `data.ts` FOREST, UPGRADES `lumber`; `hiring.ts` role; docs/features/forest.md | `scene3d/forest3d.ts`, `forestModels.ts`, `forestEdit3d.ts`, `lumberjack3d.ts`, `ui/panels/ForestShop.tsx`, `ui/LocationBar.tsx` (icons, «В кузню», cart card), `store.ts` location |
| Walking | `movement.ts` walkTo/giveWay/idleSpot (small cells: toCell/toTile) | |
| Save / migrations | `save.ts` load (all migrations inside `version === 1`), SAVE_KEY | `store.ts` autosave |
| Scene (3D) | | `scene3d/*`; material colours `models.ts` MAT_COLOR, palette `palette.ts` |
| Sound | `events.ts` GameEvent + emit() | `audio/sound.ts` playEvent, wired in `main.tsx` |
| Panels, hotkeys | | `panels/Dock.tsx` Section/ICONS/TITLES, `App.tsx` hotkeys, `TopMenus.tsx` |
