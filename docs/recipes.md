# Recipes for common changes

Step lists for typical changes. Add one when a feature adds a new kind of change.

Each also needs a test in the right `src/game/test/<area>.test.ts` and, if saved state changes, a migration (last recipe).

- **Add an item / material**: `data.ts` ItemId + ITEMS (+ SHOP, SHOP_AFTER; MATERIALS if it is stored raw). Colours for a raw
  material: `models.ts` MAT_COLOR; icon in `materialIcons.ts` (toolbar and storage tag).
- **Add a recipe**: one entry in `data.ts` RECIPES (inputs, steps: `heat(n)`, `forge(t, label)`, for blades `cool` + `coldEdge(t)`, each with a `label`; plus a `process.ts` entry, level, unlockCost, after/requires,
  `study`/`desc` for the tree). WorkTab, GrowTab and orders pick it up from RECIPES.
- **Add a blueprint unlocked in «Новый чертёж»**: item + recipe as above with `blueprint: { need: '<tree node id>' }` and `unlockCost: 0`; category in `blueprints.ts` CATEGORY_OF;
  icon, customer lines and a `process.ts` card. It is hidden from the catalogue until unlocked. A planned one without a recipe goes in `blueprints.ts` FUTURE_BLUEPRINTS.
- **Add a wood-only item**: as a recipe, but steps only at `workbench` with `shaping: true` on the step that decides quality (no forging, so no mini-game).
- **Add a job type that makes no item**: a recipe with `output: null` (see `blueprint`); its reward goes in `jobs.ts` finishJob.
  Anything else (not a recipe) means a new branch in `jobs.ts` stepWorker and `activity()`.
- **Add a station**: `data.ts` StationId (or StationKind if no recipe uses it) + STATION_DEFS (+ DEFAULT_LAYOUT);
  `panels/BuildTab.tsx` GROUPS (pick its trade) + a case in `ui/stationThumbs.ts`; 3D model in `models.ts` + case in
  `stations3d.ts` stationModel; smith pose / effects at it (steam, sparks) in `Scene3D.ts`/`smith3d.ts`; sound in `sound.ts` playEvent (jobDone by station).
  Deeper than one tile: `d` in STATION_DEFS (the smelter is 2×2); a size that depends on the stored item: `layout.ts` stationSize (ore crates 3×3). Built only after a recipe: STATION_AFTER.
  A station the smithy can do without: `optional: true` on its step, and `layout.ts` removeBlocker lets the last one go. Old saves: add it to `s.stations` in `load()` only if the game cannot go on without it.
- **Add an item that is not a material**: it is a good by itself (`isGood`): it goes to the chests, no storage to set up.
  Give it a pixel icon in `orderArt.ts` (ITEM_ICONS) and customer lines (LINES) if orders can ask for it (a test checks).
  Read goods with `stock(s)` or `count()`, never `s.inv` (it holds materials only).
- **Add a resource counter like coins/ideas**: GameState field in `types.ts` + `newgame.ts` + migration; `<Resource>` in `TopBar.tsx`
  with an icon in `ResourceBar.tsx` ICONS (materials: `materialIcons.ts`).
- **Add a panel**: component in `ui/panels/`, then in `Dock.tsx` the Section type, ICONS, TITLES and an `open === '<id>'` line in the
  window body. The hotkey comes free (`App.tsx` maps 1-N over SECTIONS); a custom size goes in `src/styles/` (the area's file) `.window-<id>`.
- **Add a worker trait**: `state/traits.ts` TraitId + TRAITS (text, good, `not` for its opposite) and a multiplier read where
  the rule is; an icon in `ui/traitIcons.ts` TRAIT_ICONS. Candidates roll it on their own.
- **Add a helper chore**: `types.ts` Chore + `helpers.ts` CHORES/CHORE_NAMES/CHORE_TEXT and its trip in helperTrip
  (a `HelperTask` kind); an icon in `helperIcons.ts` CHORE_ICONS. The tab column and the info-card switch come by themselves.
- **Add a seat or rest furniture**: `data.ts` RestKind + STATION_DEFS (`seats` ≤ w, `comfort`) + SEAT_KINDS/FOOD_KINDS;
  model in `restModels.ts` restModel (seat at SEAT_Y, back half, facing +z). Thumbs, shop tile and placement come by themselves.
- **Add a light fixture**: `data.ts` LightKind + STATION_DEFS (`light`: reach in tiles) + LIGHT_KINDS; model in `lightModels.ts`
  lightModel and its LIGHT_LOOK (flame height, colour, power, flicker). The PointLight, flicker, thumb and shop tile come by themselves.
- **Add a mine piece**: the same in `mineMap.ts` MINE_DEFS, `scene3d/mineModels.ts` minePiece, `mineBuild.ts` mineMustKeep (`MineShop.tsx` lists priced kinds by itself).
- **Add a forest piece**: `forestMap.ts` ForestKind + FOREST_DEFS (price, size, stand spot); model in `scene3d/forestModels.ts` forestPiece; it shows in `ForestShop.tsx` by itself
  (SOLD = priced kinds). A piece the woodcutters use also needs its place in `state/forest.ts` (walkItem) and a `mustKeep` count in `forestBuild.ts`.
- **Add a wall piece**: `data.ts` WallKind + WALL_DEFS (tile order follows WALL_KINDS); its look in `walls3d.ts` wallPiece; `walls.ts` passable says
  whether walkers cross it (only doors do).
- **Add a floor covering**: `data.ts` FloorKind + FLOOR_DEFS (tile order follows FLOOR_KINDS); its pattern in `floorModels.ts` pieces().
- **Add a skill to «Дерево мастерства»**: an entry in `tree.ts` TREE (a free x/y in its branch's direction, `after`, `desc` for the tooltip, `info` for the card;
  `kind: 'soon'` until it works, then `recipe`/`upgrade` pointing at RECIPES/UPGRADES); a picture in `ui/treeArt.ts` PICS.
- **Add a game event / sound**: type in `events.ts`, `emit()` in the rule, case in `sound.ts` playEvent.
- **Change the save format**: field in `types.ts`, default in `newgame.ts`, `??=` in `save.ts` load() inside `version === 1`
  (no version bump so far: bump `version` and SAVE_KEY only when a change cannot be migrated in place).
