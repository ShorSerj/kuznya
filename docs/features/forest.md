# The forest and woodcutters («Лесорубы»)

Ser's idea: a second location with its own view. The forge keeps running while the forest is on screen (one `tick`).

**Opening.** Tree node «Лесорубы» (upgrade `lumber`, 150 coins, after «Помощники» and the recipe `axe`; in test mode `openTree` learns it). It turns on the
forest icon in the bottom-left `LocationBar` (log picture) and the hiring of woodcutters. The quarry icon (pickaxe, «Шахтёры») stays grey «скоро»:
mining is not built yet, the same pattern (own location, own role, a cart or crate that is emptied at the start of a day) can be reused.

**View.** `store.ts` `getLocation/setLocation` ('forge' | 'forest', UI only, not saved). `Scene3D.ts` renders `Forest3D` (`scene3d/forest3d.ts`: own scene,
camera, orbit controls and labels layer) instead of the forge while in the forest; `edit3d.ts` ignores the pointer there. In the forest a left button
«← В кузню» and a card with the cart's count and what each woodcutter does. The light follows the hour (dusk after 17:00, night when the day is over).

**Layout.** `forestMap.ts`: the 22 trees that can be felled (`CUT_TREES`), 70 background trees and the clearing (`CLEARING`, an ellipse of tiles). The pieces on the clearing
are `GameState.forest.items` (`ForestItem`: kind, top-left tile, rot; defaults `defaultForestItems`, old saves get them in `save.ts`): cart 2×2, bedroll 1×2, block 1×1, sawhorse 2×1,
torch and campfire 1×1 (`FOREST_DEFS`: price, size, where a woodcutter stands). A woodcutter works at the nearest piece of the kind (`forest.ts` nearestItem, kept in `lj.at`) and
sleeps on his own bedroll (`bedOf`: first bedroll for the first woodcutter, and so on). The tree positions are seeded, so they are the same on every load.

**Woodcutter** (`Worker.role` 'lumberjack', `Worker.lj` = place, round, `energy`, `tasks`; `MAX_LUMBERJACKS` 2, wage `LUMBERJACK_WAGE`, helper traits plus `axeman` /
`frail`). Four stats after Ser's sample card: `speed`, `chop` «Рубка» (blows per tree `treeHits` / per log `logHits`: 12 / 8 minus 2 per point, `axeman` −2),
`saw` «Распил» (`sawSeconds`: 10 s minus 1 per point), `stamina` «Выносливость» (`maxEnergy`: 50 + 20 per point, `frail` −10, shown as «оз»; 1 point drains per
`FOREST.tire` s of work, sleeping gives it back at `FOREST.sleep` s a point). Hired in «Работники» → «Нанять» → «Лесоруб» (own tab, `GameState.lumberCandidates`);
he needs **no bench** (`hiring.ts` skips the seat check, `forgeCrew()` counts only the forge's people for seats and mood) and his x/y stay at −1000, away from the
forge floor, so `movement.ts` never meets him; his position is `lj.x/lj.y`.
Info card: «Место работы: Лес» («Изменить» greyed «скоро») and checkboxes «Рубить деревья» / «Пилить брёвна» / «Рубить древесину» (`setLumberTask`). All three: he does
the whole round himself. With fewer, felled logs lie by the sawhorse (`forest.logs`) and sawn billets by the block (`forest.billets`) until a mate with that task takes them.
Round (`state/forest.ts` stepLumberjack, `nextWork` picks downstream first: split, then saw, then fell): nearest standing tree → fell (blows × `FOREST.hit`; the tree leans in
the scene) → log to the sawhorse → saw → billets to the block → split → `FOREST.yield` (3) firewood into the cart. XP per tree. He sleeps on the bedroll when stamina
runs out, when the cart is full, when there is nothing for him, and after 19:00 (he finishes the round first; `nextDayBlocker` waits for him like for the smiths).
Felled trees (`GameState.forest.felled`: id → day) grow back after `FOREST.regrowDays`.

**Delivery.** `sim.ts` startNextDay → `startForestDay`: trees regrow, and the cart's firewood goes to the forge as `wood` (what does not fit in the wood
storages stays in the cart, with a log line). Wood is what the recipes already use (`wood` material).

Save: `forest` and `lumberCandidates` are defaulted in `save.ts` load(). Tests: `src/game/test/forest.test.ts`.

**Building in the forest.** «Мастерская» shows `panels/ForestShop.tsx` («Мастерская леса») instead of the forge's tabs and walls (Ser: nothing of the forge is built in the forest): tiles for
bedroll 500, sawhorse 300, block 150, torch 150, campfire 100 (greyed «скоро»: wood crate, field kitchen), «Переставить», «Разобрать» (half the price back). Rules in `state/forestBuild.ts`
(`buildForest`, `moveForest`, `removeForest`, `forestPlaceBlocker`: only on the clearing, no overlap; `mustKeep`: the cart, a block and a sawhorse stay, and a bedroll for every woodcutter).
UI mode `EditMode` `{ type: 'forest' }` (`store.ts`; Q/E turn); pointer, tile grid and the green/red ghost in `scene3d/forestEdit3d.ts`; models of the pieces in `scene3d/forestModels.ts`
(also the shop pictures via `stationThumbs.ts` forestThumb); torch and campfire have a real PointLight.
