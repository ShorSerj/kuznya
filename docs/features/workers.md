# Workers: window, info card, mood, levels, work rules, hiring

Everything about smiths as people (helpers have their own doc).

«Работники» (`panels/WorkersTab.tsx`, 6th dock icon) is a centred window of fixed size: tab «Кузнец», a cards/list toggle,
five columns by the work a smith takes (`Worker.work`): «Все задачи», «Изготовление для торговцев», «Изготовление для
стоек» (for sale), «Разработка» (blueprints only), «Торговые маршруты» (greyed «скоро»); drag a card to another column to change it (`work.ts` setWorkMode), footer with the day's total wage, «Настройки» (disabled, later) and «Нанять».
A card: level badge top left, specialty badge top right (`workerIcons.ts` SPECIALTIES, only `smith` so far), portrait (the
scene's smith model, `stationThumbs.ts` smithPortrait, shirt from `palette.ts` shirtOf), name ribbon, pips for the three stats.
The card is a fixed 620 px tall; its right column (`.wi-right`) scrolls if content (miner: four stats, place of work with two flags and an ore dropdown) still doesn't fit, so nothing overlaps; the place-of-work box wraps (`.wi-lumber`) instead of squeezing labels.
A click selects the smith in the scene and opens «Информация о работнике» (`WorkerInfo.tsx`, portalled into `.stage`,
centred over the window, Esc closes only it): full-height portrait (`smithFull`), name with a pencil to rename
(`actions.ts` renameWorker), level and an XP bar, wage, the three stats with pips; smithing/carpentry rows show one value per material
(copper, bronze ingots; wood): his average seconds per piece made of it (`rules.ts` materialTimes over statTime, smelting
left out), hover: «Кузнец придаёт форму слитку за N с.» (Ser's sample; many recipes must not crowd the row). Under it his traits (tile + line). The work box: his work line (`WORK_TEXT`) with its picture, «Изменить» opens
`TaskTypeWindow` («Изменить тип задачи», texts exactly as Ser's sample; «Все задачи» is not there, only its column); «Порядок создания» (`Worker.pick`, Ser's sample: none / dearest / cheapest /
hardest (level, then working time) / easiest / metal items / wooden items; work that makes no item is never «cheap» or «easy»).
Not built yet but shown greyed (Ser: show everything, disable what is not there): «Взять управление на себя»,
«Настройки», «Торговые маршруты».
Satisfaction (`state/mood.ts`, `Worker.mood` 0..100, the player has none): each new day (`sim.ts` payWages → dailyMood) a hired
smith's mood moves (at most `MOOD_STEP`) toward `moodTarget`: 65 at the fair wage (`fairWage`: stats, level, traits; the same
formula prices candidates), ±`MOOD_PER_COIN` per coin above/below; a day ending in debt costs everyone `MOOD_DEBT`. ≥70 «доволен»:
work ×0.9; <40 «недоволен»: ×1.15 (`rules.ts` stepTime × moodFactor); at 0 he leaves (fireWorker). The info card shows a face
(`workerIcons.ts` MOOD_ICONS) with a tip (fair wage, effect) and «−»/«+» on his wage (`setWage`); the «Работники» footer shows
the hired smiths' average face beside the total wage. A level-up raises fairWage by 3 but the wage only by `WAGE_PER_LEVEL`,
so a growing smith wants a raise.
Levels (`state/levelup.ts`): each new level gives a stat point and a hired smith +`WAGE_PER_LEVEL` a day. «Стратегия повышения
уровня» (`Worker.levelUp`): «Вручную» (points wait; in the info card «−»/«+» before each stat plan them, the pips and the
times show the change in green, «Подтвердить» spends them via `spendStatPoint`, «Сбросить» drops the plan), «Сначала самый
высокий навык» / «Все навыки в равной мере» (spent at once; ties go smithing, carpentry, speed), «Не повышать уровень» (the XP bar
stays full; switching the plan levels him up then).
Rules (`state/work.ts`): `planOrder` tags every job it queues, ingots included, with `Job.forOrder`; a blueprint (no output) is
taken only in «Все задачи» and «Разработка»; `jobs.ts` stepWorker
takes his own queue first, then shared jobs he `takesJob` (orders: forOrder set; stock: not set), sorted by `byPreference`
(stable, queue order among equals). A job he holds already he finishes whatever the mode. «Уволить» asks once more, then
`actions.ts` fireWorker: his job goes back to the shared queue from the start, inputs back to the stores (a finished piece
he carried goes to the chests), his personal queue becomes everyone's; the player cannot be fired. Stats change the rules (`state/workers.ts`): stat 2 (`STAT_BASE`) is the baseline;
speed ±10% walking per point (`movement.ts` advance), smithing −8% time per point at forge/anvil, carpentry at the workbench
(`rules.ts` stepTime takes the worker). Each smith has his own `wage` (player 0); `sim.ts` payWages pays `totalWage`.
Hiring (Ser's sample): «Нанять» pops a list of specialties above it (Кузнец (N) live; Помощник, Учёный, Кассир, Шахтёр,
Лесоруб greyed; now Помощник, Инженер and Лесоруб are live once learned, see forest.md), Кузнец opens `HireWindow.tsx`: `GameState.candidates` holds `HIRE_SLOTS` people (null = hired from, refilled
on a new day in `sim.ts` payWages, or all three anew by «Обновить» for `HIRE_REFRESH_COST`). A candidate has level 1–2, stats
1–3, exactly two traits (a strength and a weakness, 10% two strengths; never a trait and its opposite), wage and price from his stats, level and traits (`hiring.ts`; three candidates per role, four once the tree node «Найм II» is learned: upgrade `hiring2`, 130 coins, `hireSlots(s)`, `HIRE_SLOTS_II`;
rollCandidate). Traits (`state/traits.ts` rollTraits; old saves topped up to two, the player has none): thrifty/greedy wage, swift/slow walking ×1.2/×0.8, steady spoils half as often,
careless cracks the edge twice as often, quick/slow learner xp ×1.25/×0.75, draftsman drafting ×0.75. Engineers («Инженер», `Worker.role` 'engineer', Ser's sample «Учёный»; docs below): hired once the tree node «Инженеры» (upgrade `engineers`, 100 coins, after «Чертёжный стол»; `hiring.ts` roleOpen) is learned, `GameState.engineerCandidates`, `MAX_ENGINEERS` = 3 apart from smiths and helpers, traits as a helper's plus
`draftsman`. Stats: speed, «Исследование» (`research`: −8% drawing time a point, shown as ideas a day `workers.ts`
ideasPerDay) and «Сотрудничество» (`coop`: +10% a point to his ideas while another engineer is hired; the fraction is kept in
`Worker.ideaPart` and paid out as whole ideas in `jobs.ts` ideasFor). He needs no queue: with no job `stepWorker` gives him his
own «Инженерный чертёж» (`enqueue` with assignee) and he draws it at the drafting table (waits when it is taken: more tables
mean more engineers at work); he never forges, carries or takes shared jobs, and a fired engineer's blueprint goes with him.
The tab «Инженер» of «Работники» has one group «Разработка»; the info card has the lightbulb badge, the three stat rows, the
description «Улучшает чертежи, создавая очки разработки». Teal coat (`SHIRT_ENGINEER`). The old
`buyUpgrade('apprentice')` (fixed `HIRES`) is kept for old saves' lookups and tests but no longer shown.
