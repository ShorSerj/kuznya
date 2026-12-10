# Storages, storage window, chests

Material storages (bins), their window, chests for finished goods.

Storage: each material has its own storage (`bin`, +`BIN_CAP`). Ingots lie on a low pallet, wood on an iron rack (1 tile each),
ore/coal/tin in a big crate of 3x3 tiles with a 3-tile work line (Ser: such bins were big; `data.ts` CRATE_ITEMS/CRATE_SIZE).
A storage's size depends on its material, so `layout.ts` stationSize/footprint/tilesOf/canPlace take the item, and every caller
passes `st.item`. Old saves: `fitCrates` (in `load()`) moves a 1-tile crate that no longer fits to the nearest free place, or takes
it down for its full price when there is none (stock is pooled, nothing is lost). Model: `storeModels.ts` crateModel; the picture shows the stock piece by piece and a small dark tag above (icon + number) shows how much
that storage holds (`layout.ts` binStock: storages of one material fill one after another). The only label over equipment:
Ser does not want name labels. The general storage (`storage`) is switched off by `GENERAL_STORAGE = false` in `data.ts`:
not buildable, not in new games, and `load()` turns an old save's one into bins on the same tiles (`replaceGeneralStorage`; big crates go wherever they fit).
Set the flag to true to bring it back; its code is all still in place.

Storage window (`BinWindow.tsx`, rules in `state/bins.ts`): a storage switches its material only within its kind
(`BIN_KINDS`: ingots on a pallet, wood on a rack, ore/coal/tin in a crate), only to a material on sale or in stock, and only
when the old material still fits in its other storages (stock is pooled per material, so nothing is thrown away). The type
picker floats over the window. «Пополнить запасы» buys 1/5/10 at `SHOP` price, limited by this storage's free room
(`binRoom`); no debt: a button greys out when coins run short (price in red).

Quick refill (`edit3d.ts`, rules `bins.ts` refillPlan/refillBin): hovering a storage in the scene outlines it in yellow and shows a hint
«Щелкните правой кнопкой мыши, чтобы пополнить N за M»; right click buys up to the brim (`binRoom`) at `SHOP` price. Same rules as the window:
no debt (price red with the reason when coins are short), «Склад полон» when nothing fits. Only outside build/move modes.

Finished goods (every item not in `MATERIALS`) live in chests, not in `s.inv`: station `chest` (1 tile, `CHEST_CAP` pieces of any
kind) keeps them in `Station.goods`. `s.inv` holds materials only; `stock(s)` merges both, and `count`/`add`/`takeAny` go through it,
so selling and orders take goods out of the chests on their own (`add` puts goods in the first chest with room, takes from the last).
A smith carries a finished piece to the nearest chest with room (`jobs.ts` dropFor -> finishJob putInChest). Goods room is shared:
`storageCap` for a good = chests × `CHEST_CAP`, and `hasRoom` counts all goods plus queued goods. A chest with goods, or the last one,
cannot be taken down. Clicking a chest or a resource storage (`edit3d.ts` chestUnder via `store.ts` opensWindow) sets `store.ts` openStore; `App.tsx` shows `ChestWindow` top right, `BinWindow` in the middle of the screen. New games have one chest (`DEFAULT_LAYOUT`); `load()` gives old saves one via `giveChest`.

Storages II (Ser): tree node `storage2` = upgrade `storage2` (150 coins, `data.ts` UPGRADES). It does not change capacities by itself; it opens
level-2 storages and chests: `Station.lvl = 2` (missing = level 1). A level-2 one holds `BIN_CAP_2` (60) / `CHEST_CAP_2` (40) instead of 30 / 20
and costs `STORE2_COST` (bin 90, chest 70; `storeCost(kind, lvl)`, also the refund base). Read capacity per station: `inventory.ts` `binCap(st)` /
`chestCap(st)` (storageCap sums them). Two ways to get one: the «Хранение» group of «Мастерская» lists them after the level-1 tiles (grey with
«2 ур.» tag until the node is learned; build mode carries `lvl`, `layout.ts` `build(..., lvl)`), or the arrow button at the top of the storage / chest
window (`ui/UpgradeButton.tsx`, rules `layout.ts` `upgradeBlocker`/`upgradeStation`: pays the price difference, same place). Names get «, 2 ур.»
(`stationName`). Look: `scene3d/storeModels2.ts` `addLevel2` adds steel corners and brass trim to the level-1 model (a level-2 pallet also has side boards and stacks 4 layers of ingots, `palletModel(.., lvl2)`) (scene `stations3d.ts`, thumbs `stationThumbs.ts`).
