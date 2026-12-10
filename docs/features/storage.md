# Storages, storage window, chests

Material storages (bins), their window, chests for finished goods.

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
