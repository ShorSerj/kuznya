# Orders and «Витрина»

Orders window, self-completing orders, the showcase where helpers hand pieces to traders.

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


«Витрина» (`state/showcase.ts`, station `showcase`, 2 tiles, «Мастерская» group «Торговля», tree base node; Ser 2026-12-10):
the window where traders get their orders. Smiths always carry a finished piece to a chest (chests = temporary keeping). When
the smithy has a showcase and a helper with the `items` chore (`viaShowcase`), an order's piece is not handed over at once:
it goes to the chest, a helper takes what taken orders wait for (`chestToEmpty`, worst passing quality first, a bagful) to the
showcase, and it is handed over there (`deliverPiece`, earliest order first); a piece no order wants stays on the showcase
(`Station.goods`, counted by `stock()`, sold first by `add(-n)`, tag `stations3d.ts` syncTray; click opens `ChestWindow`).
`planOrder` subtracts `orderOnWay` (pieces in chests, bags, showcase) so nothing is made twice; «В работу»/accepting hands over
what lies on the showcase (`handOverAtShowcase`). Without a showcase or such a helper, orders work as before (straight from the
smith, `handOverStock` from chests). `load()` moves goods left on stations by PR #62 into the chests. Model: `storeModels.ts`
showcaseModel (counter, window frame, striped awning, shutters, goods by fill).
