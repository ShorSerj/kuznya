# Helpers («Помощники»)

Playtest flag `data.ts` TEST_COINS = 100000: `store.ts` tops coins up to it on every load/new game (0 = off, delete when testing ends).

Helper role, chores (restock, items, smelt), trips, chores window. Order handover: `orders.md`.

Helpers («Помощники», `state/helpers.ts`, Ser's sample text): the tree node is the upgrade `helpers` (coins; for Ser's
playtest `data.ts` HELPERS_OPEN = true makes `store.ts` learn it for free in every game via `openHelpers`); then «Нанять» →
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
