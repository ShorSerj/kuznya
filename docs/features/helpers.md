# Helpers («Помощники»)

## Режимы игры
Settings → «Заново: тестовый режим» / «Заново: обычная игра» start a new game with `s.mode` = `test` or `normal` (`newGame(rng, mode)`, saved; old saves get `test`). In test mode `store.ts` `playtest()` on every load/new game: opens the tree and helpers (`openTree`), tops up coins, ideas and blueprint points to `TEST_MODE_TOPUP` (`data.ts`). Normal mode: real balance (60 coins). `MINIGAMES` is a separate global flag.

Helper role, chores (restock, items, smelt), trips, chores window. Order handover: `orders.md`.

Helpers («Помощники», `state/helpers.ts`, Ser's sample text): the tree node is the upgrade `helpers` (coins; for Ser's
in test mode `store.ts` learns it for free via `openHelpers`); then «Нанять» →
«Помощник» opens `HireWindow` with `role="helper"` (`GameState.helperCandidates`, `candidatesOf`; `MAX_HELPERS` apart from the
`MAX_WORKERS` smiths, both need seats). `Worker.role` 'helper' (missing = smith), stats speed + `bag` («Размер сумки», units a trip,
`bagSize`; `ROLE_STATS` per role drives cards, info rows, level-ups, `fairWage` via `statValue` from `HELPER_WAGE`), helper traits only
(`HELPER_TRAITS`). Chores (`Worker.chores`, any mix, switches in `HelperChores.tsx`, or drag the card to a column of the
«Помощник» tab: «Все задачи», one chore, «Без задач»): `restock` — when a smith takes a job, `callPorter` sends the nearest free
helper (`Job.porter`, `Worker.task`, bag in `Worker.load`); the smith walks straight to the first station and waits (`awaitPorter`),
the helper brings a bagful a trip and hands it over beside him (`movement.ts` besideSpot); `items` — see «Окно выдачи» below; `smelt` — helpers take smelting jobs (`isSmelting`, at the smelter) and smiths
leave those to them. XP: `XP_PER_UNIT` per unit carried. No trips after 19:00; a trip whose job went back drops the bag back
(`dropTask`, also on firing). Ser's «Переноска слитков между хранилищами» is not needed: stock is pooled per material. Model: `room.ts`
smithModel(shirt, helper) — no apron or beard, felt cap, sack on the back, ochre `SHIRT_HELPER` (`palette.ts` shirtFor).


A helper's chores in his info card (`HelperChores.tsx`) look like a smith's work box (Ser): a line + «Изменить», which opens
«Задачи помощника» with a card per chore that switches it on or off.

## Smelting is supply (auto-melt)

A helper with the `smelt` chore does not wait for the player's queue: when he is free and no melt waits, `helpers.ts` autoSmelt puts one in the queue himself, for as long as there is ore and coal and room for the ingots (`enqueue` checks both). The ingot the smithy has least of goes first; only ingots made from raw ore and coal (copper), alloys such as bronze still come from the player's queue. Test: `test/helpers.test.ts`.
