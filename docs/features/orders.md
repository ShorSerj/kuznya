# Orders and «Окно выдачи»

Orders window, self-completing orders, the pickup window in the right wall.

«Заказы торговцев» (`panels/OrdersTab.tsx`) shows `MAX_TAKEN_ORDERS` slots of one fixed height. A taken order is a row:
'!' for urgent (with its seconds left), customer portrait, parchment speech bubble, item tile with ready/needed count and one
status line under it (в работе / В работу / нет сырья / нет места / не умеем), an arrow, reward (coins, plus a lightbulb with the amount when the order pays ideas), red × to give it up.
There is no «Отдать»: orders complete by themselves. `planOrder` tags each final craft with `Job.orderId`; when a smith
finishes it, `jobs.ts` finishJob calls `orders.ts` deliverPiece and the piece goes to that very order (`Order.delivered`),
never to another order of the same item; a piece below the order's quality, or whose order is gone, goes to a chest.
At `startOrder` (accepting, or «В работу») pieces already in the chests are handed over first (worst passing quality).
The order pays (coins, and `Order.ideas` if any) the moment `delivered` reaches `qty`. The tile shows delivered/qty. An empty slot says «Эта ячейка заказа пуста» with «Выбрать (N)», which opens the
Picker over the screen: the offers waiting for an answer, «Взять» or ×. Customer and words are derived from the order id
(`orderArt.ts` customerOf), so nothing new is saved. Hovering an item tile shows name, quality and inputs; clicking it opens
«Информация о предмете» (inputs → arrow → card with name, price, picture; an input that is made here, like an ingot, opens
its own recipe; ⚒ opens the process card).


Size of offers (Ser 2026-12-10): `sim.ts` updateOrders takes `qty` from `orderQtyRange(day)` (`data.ts`): 4–6 pieces on the first day, both ends +1 every `ORDER_QTY_DAYS_PER_STEP` (2) days, capped at 20–30. Reward is price × qty × factor, so it grows with size.
Ideas (Ser 2026-12-10): rare, `ORDER_IDEAS_CHANCE` 15% of offers carry `Order.ideas` = max(1, round(qty / `ORDER_IDEAS_PER_QTY`(4))), paid with the coins in `completeOrder`; the rest pay coins only. Old saves: `save.ts` sets `ideas ??= 0`.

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

## Качество заказа

Качество изделий задаёт чертёж, поэтому заказ «хорошего» качества можно взять, только когда чертёж улучшен до него.

## Изделие не подошло по качеству

Если изделие (например, треснуло при закалке), сделанное под заказ, хуже требуемого качества («хорошие гвозди», а вышли обычные), оно кладётся в сундук
(может пригодиться другому заказу), а `finishJob` (state/jobs.ts) сразу ставит в очередь ещё одно через `planOrder`
с тем же заказом. Так повторяется, пока изделие не подойдёт и заказ не будет сдан. Нехватка сырья пишется в журнал.
Тест: `orders.test.ts`.

## Какие заказы приходят
Заказчики приходят каждые `ORDER_EVERY` (12 «дней-долей»), одновременно ждут ответа до `MAX_OFFERS` = 4. Иногда (30%) просят «хорошее» качество, даже если чертёж его ещё не даёт: такой заказ нельзя взять, он подталкивает улучшить чертёж.
