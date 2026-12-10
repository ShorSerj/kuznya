# The mine and miners («Шахтёры»)

Ser's idea, by analogy with the forest (forest.md): a second underground location. The miner stands in a cramped cave with little room,
and the ore veins lie round its wall. The forge keeps running while the mine is on screen (one `tick`).

**Opening.** Tree node `miner` «Шахтёры» (upgrade `mining`, 180 coins, after «Помощники» and «Плавка меди»; in test mode `openTree` learns it).
It turns on the pickaxe icon in the bottom-left `LocationBar` and the hiring of miners. `store.ts` Location 'mine'.

**View.** `scene3d/mine3d.ts` (Mine3D: own scene, camera, orbit controls) is drawn instead of the forge; it shares the forest's labels layer in `Scene3D.ts`.
Dark: dim hemisphere light, lanterns have a real PointLight. Left button «← В кузню» and a card with the cart's ore by kind and what each miner does.

**Layout.** `mineMap.ts`: the cave floor `CAVE` (ellipse 4.8×3.6 tiles) and `VEINS`: 12 faces round the wall, kinds copper_ore / tin / coal in a fixed order (mostly
copper). Pieces on the floor are `GameState.mine.items` (`MineItem`; defaults `defaultMineItems`, old saves get them in `save.ts`): ore wagon 2×2 (`cart`), bedroll 1×2,
crushing stone 2×1 (`sorter`, 350), lantern 1×1 (120, light), prop 1×1 (80, shoring, decoration). Models in `scene3d/mineModels.ts` (heaps of ore on the wagon, rubble by the stone).

**Miner** (`Worker.role` 'miner', `Worker.mn`, `MAX_MINERS` 2, wage `MINER_WAGE`; traits: helper traits plus `pickman` (−2 blows) and `frail`). Stats `speed`, `dig`
«Добыча» (blows per vein `digHits`: 14 − 2 per point, `pickman` −2), `crush` «Дробление» (`crushSeconds`: 9 s − 1 per point), `stamina` (same `maxEnergy` as the woodcutter,
`MINE.tire`/`MINE.sleep`). Hired in «Работники» → «Нанять» → «Шахтёр» (own tab, `minerCandidates`); no bench (`forgeCrew` skips him), x/y at −1000, his place is `mn.x/mn.y`.
Info card: «Место работы: Шахта» and checkboxes «Добывать руду» / «Дробить породу» (`setMineTask`); with only one, rock loads lie by the stone (`mine.rubble`) until a mate crushes them.
Round (`state/mine.ts` stepMiner): `nextVein` picks the free face of the ore the smithy has least of (stock + cart + rubble, weighed by `MINE.weight`, distance breaks ties) →
break (blows × `MINE.hit`) → load of rock to the stone → crush → `MINE.yield` (3) ore into the cart; XP per vein. He sleeps like the woodcutter (full cart, nothing to do, after 19:00).
A worked-out face (`mine.worked`: id → day) gives ore again after `MINE.regrowDays` (a new drift).

**Delivery.** `sim.ts` startNextDay → `startMineDay`: each ore from the cart goes to its crate (`storageCap` of that ore); what does not fit stays, with a log line.
Tin only arrives once there is a tin crate.

**Building.** «Мастерская» in the mine shows `panels/MineShop.tsx` («Мастерская шахты»), rules in `state/mineBuild.ts` (floor only, no overlap, `mineMustKeep`: cart, stone,
a bedroll per miner), pointer in `scene3d/mineEdit3d.ts`, `EditMode` `{ type: 'mine' }`. Greyed «скоро»: rails for the wagon, drainage.

**Stages (Ser).** At first a miner digs only copper. «Оловянные жилы» (`mineTin`, 120) and «Угольные пласты» (`mineCoal`, 120) are upgrades in the mining branch of the
tree (left, up: «Шахтёры» → both → «Железная руда» = upgrade `mineIron`, 150, iron ore for the bloomery); `openOres(s)` lists the ores he may dig. Old saves with `mining` get tin and coal in `save.ts`; iron is learned in the tree. Iron faces: two of the 12 veins (`mineMap.ts` ORDER). On the info card the
dropdown «Добывать» picks «Авто — чего меньше» (default, as before) or one open ore (`Miner.target`, `setMineTarget`); with a chosen ore and no free face of it he rests.

Save: `mine` and `minerCandidates` are defaulted in `save.ts` load(). Tests: `src/game/test/mine.test.ts`.

**Visibility.** The camera looks from the south, the player can turn it, so faces and wall rocks are drawn low all round (below a miner's shoulder), few props stand and none on the south side, and a miner stands 1.4 tiles in front of his face: he is never hidden behind the ore.

Pickaxe model (`scene3d/miner3d.ts`): the head lies in the swing plane (along the haft's local Z), so the tip, not the flat side, goes into the vein.
