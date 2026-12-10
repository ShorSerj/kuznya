# Forging chain

Steps of forged items: forge, anvil, barrel, cold edge; smelting ingots at the smelter.

Forged items go forge -> anvil -> (barrel) -> anvil -> workbench, as in a real copper/bronze smithy: `heat(n)` at the forge,
`forge()` on the anvil (quality decided), `cool` in the water barrel (`optional`; without a barrel the next step waits `AIR_COOL`
on air), `coldEdge()` cold hammering that work-hardens the edge (+1 grade, `HARDEN_CRACK` chance of −1). Copper and bronze are
not hardened by quenching: real quench and temper come with steel. Every step has a `label`; real-life text lives in `process.ts`.

## Grindstone («Точильный камень»)

Forged blades (knife, axe) now go forge -> anvil -> barrel -> anvil (cold edge) -> grindstone -> workbench (handle). The `sharpen` step
is `optional` like the barrel: `skipsStep` passes it over when the workshop has no grindstone, and the blade simply goes on dull. With one,
`jobs.ts` sharpenEdge gives +1 quality grade (cap «Шедевр»; a spoiled piece gains nothing). The station is unlocked by the `whetstone` upgrade
(tree node «Точильный камень», 90 coins, after axe and barrel): `data.ts` STATION_UPGRADE, checked in `layout.ts` canBuild; the «Мастерская»
tile shows locked until then. Built from «Обработка металла»; the last one can be taken down. Tests: `progression.test.ts`.

## Smelter («Плавильня»)

Ingots are smelted at their own station, `smelter` (a clay shaft furnace taller than a man, 2×2 tiles, 200 coins; Ser: real ones were big, bigger than the forge): copper from ore and coal,
bronze from copper and tin in a crucible. The forge only heats blanks. It is built in «Мастерская» once «Плавка меди» is
learned (`data.ts` STATION_AFTER, `layout.ts` canBuild; locked tile with a hint in `BuildTab.tsx`). Bellows are a forge upgrade (see below); the smelter has its own lining upgrade. Without a smelter `orders.ts` planOrder asks for ingots instead of ore (`hasStations`).
Old saves that knew smelting get one beside the forge for free (`layout.ts` giveSmelter). Model: `models.ts` smelterModel
(glowing tap hole as `coals`, light and smoke in `Scene3D.ts`). Its depth comes from `StationDef.d` (missing = 1): `layout.ts` footprint/standSpot/tilesOf put the work line past it. Tests: `test/smelter.test.ts`.

Bellows («Меха для горна», Ser: upgrade by click, like the lining): tree node `bellows` = upgrade `bellows` (100 coins) gives the right to fit them and still unlocks bronze. Clicking a forge opens `ui/ForgeWindow.tsx` with the same arrow button (`UpgradeButton`, `layout.ts` upgradeBlocker/upgradeStation, `BELLOWS_PRICE` 80): that forge gets `Station.lvl = 2`, its forging steps take 25% less (`BELLOWS_SPEED`, `rules.ts` stepTime takes the station), and the bellows show on its model (`forgeModel(bellows)`). Per forge, not global; the smelter no longer uses them. Old saves with the skill learned get `lvl = 2` on every forge (`save.ts`). Refund counts the full price (`storeCost`).

Bloomery («Сыродутная печь», Ser; renamed from «горн» because it was mistaken for the forge): its own station `bloomery` (2×2, 260 coins, `scene3d/bloomery.ts`: a squat clay shaft with tuyeres, hand bellows always on and a bloom on a slab), opened by the tree node `bloomery` = recipe `iron_bloom` (8 ideas, needs «Плавка бронзы» and the lining upgrade). 3 `iron_ore` + 2 coal → 1 `iron_bloom` («Железная крица», a material on the ingot pallet, 30 s; the forge's bellows do not apply). Ore comes from the merchant (`SHOP_AFTER`, 3 coins, stored in the ore crate) or from the mine (`mineIron`). The bloom is not forged into bars yet: iron goods and «Железо» are still `soon`. Helpers with the `smelt` chore melt it too (`helpers.ts` RAW). Clicking it opens `ui/BloomeryWindow.tsx`: what it is (not the forge), what it needs with the stock, a «Выплавить крицу» button that queues the recipe (with the reason when disabled) and what comes next. The «Работа» card of a level-0 recipe names its station. Next step: tree node «Железо» = recipe `iron_bar` (10 ideas, after the bloom): 1 bloom → 2 `iron_bar` («Железный прут», material, pallet), forge heat 8 s + anvil 14 s, level 1 (mini-game or auto like other forged items). `helpers.ts` isSmelting now needs every step at a smelter/bloomery, so helpers do not take the forging. The planned iron blueprints in «Чертежи» stay «Недоступно» (`blueprints.ts` FUTURE_BLUEPRINTS). Tests: `test/bloomery.test.ts`.

Fireclay lining («Огнеупорная обмазка», Ser): tree node `lining` = upgrade `lining` (100 coins, `treeFurnaces.ts`). Clicking a smelter opens `ui/SmelterWindow.tsx` (top right) with the same arrow button as storages (`UpgradeButton`, `layout.ts` upgradeBlocker/upgradeStation, `LINING_PRICE` 120 coins): the smelter gets `Station.lvl = 2`. A lined smelter melts 20% faster (`LINING_SPEED`, `rules.ts` stepTime takes the station) and every 4th melt gives one more ingot (`LINING_BONUS_EVERY`, `Station.melts`, `jobs.ts` advanceStep: ore not lost to slag). Look: paler chamotte shaft, firebrick ring, iron bands (`smelterModel(bellows, lined)`). Refund counts the full price (`storeCost`).

## Mini-games off (`MINIGAMES`)

`data.ts` `MINIGAMES = false` (Ser: off for now): `rules.ts` needsMinigame is always false, so every forging step runs automatically
for everyone, and the «Вручную» button in `WorkTab.tsx` is hidden. The mini-game code (`minigame.ts`, `ForgeOverlay.tsx`, strikes) is kept; set true to restore the hybrid mode.

## Carpentry and mixed goods («Столярное дело»)

Six items, all blueprints from «Новый чертёж» (`blueprint: { need }`, a base node is learned from the start, so those are open at once):
wood only, made at the workbench by the workers' `carpentry` stat: Киянка (`smithy`), Табурет (`rest`); wood plus a forged metal part, fitted at
the workbench last: Ведро с медными обручами (`barrel`), Лопата (`axe`), Вилы («Плавка бронзы»), Сундук с кованой отделкой (`chest`).
Mixed goods forge first (quality is decided at the anvil), the bench step only joins the parts. For wood-only goods the quality is an automatic
roll at the step flagged `shaping: true` (`jobs.ts`, never a mini-game; `ProcessCard` marks it). Shelves in `blueprints.ts` CATEGORY_OF
(tools: Киянка, Лопата, Вилы; inventory: Табурет, Ведро, Сундук). Icons and customer lines in `orderArt.ts`, real-life steps in `process.ts`. Tests: `test/carpentry.test.ts`.
