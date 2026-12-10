# Кузня — notes for Claude

Browser crafting/management game about a smithy, top-down 3D view. Vite + TypeScript, Three.js scene, React UI, Web Audio, Vitest.
No external assets: 3D models (from primitives), pixel icons and sounds are generated in code. Live: https://shorserj.github.io/kuznya/ (deploys on push to main).

This file is loaded into every turn, so it stays short. Details live in `docs/`, read them only when the task touches that area:

| Read when | File |
|---|---|
| looking for a file not named below | `docs/code-map.md` (every file, one line each) |
| looking for where a mechanic's rules and UI live | `docs/mechanics.md` |
| making a typical change (item, recipe, station, panel, trait, chore, seat, tree skill, save field) | `docs/recipes.md` |
| ideas, «Дерево мастерства», milestones | `docs/features/tree.md` |
| storages, storage window, chests | `docs/features/storage.md` |
| forging steps, barrel, cold edge, smelter | `docs/features/crafting.md` |
| «Мастерская» build window, placement, rest-furniture shop | `docs/features/workshop.md` |
| orders, «Окно выдачи» (pickup window) | `docs/features/orders.md` |
| smiths: window, info card, mood, levels, work rules, hiring, traits | `docs/features/workers.md` |
| working day, rest, seats, comfort | `docs/features/workday.md` |
| helpers and their chores | `docs/features/helpers.md` |
| walking, pathfinding, jams | `docs/features/walking.md` |
| «Чертежи» (blueprints catalogue window) | `docs/features/blueprints.md` |
| the forest, woodcutters, cart, locations | `docs/features/forest.md` |
| the mine, miners, ore cart | `docs/features/mine.md` |

Do not read `package-lock.json`, `docs/demo.gif`, `docs/3d-preview/`. Read big files in parts (search first, then the lines you need).

Doing a feature? Follow the skill `.claude/skills/kuznya-feature/SKILL.md` (find files fast, test, docs, ship).

## Commands

- `npm ci` — install (once per fresh clone)
- `npm test` — Vitest, all rule tests (`src/game/test/*.test.ts`), < 1 s; one area: `npx vitest run src/game/test/orders.test.ts`
- `npx tsc -b` — type check (strict, `noUnusedLocals`, `noUnusedParameters`)
- `npm run build` — type check + production build (what CI runs, with `npm test`)

## Short code map

```
src/main.tsx       entry: React, game events -> sound, CSS imports (order matters)
src/game/          rules, pure TS (no Three/React/DOM)
  data.ts          static content: items, recipes, shop, upgrades, stations, balance numbers
  tree.ts          «Дерево мастерства» nodes and goals;  process.ts «Техпроцесс» texts
  movement.ts      walking on small cells;  minigame.ts forging mini-game;  events.ts event bus
  store.ts         React store: act(), useGame(), UI-only state, autosave
  state/           GameState and every rule; import from '../game/state' (index.ts)
    types newgame inventory rules workers traits hiring helpers showcase work mood levelup
    bins layout actions orders sim workday jobs activity tree save
  test/            rule tests by area + setup.ts (newGame, noWindow, run, runUntil, passDay)
src/scene3d/       Three.js scene: Scene3D (loop), stations3d, edit3d (pointer), models, storeModels,
                   restModels, room (smith rig), smith3d, fx3d, strike, palette
src/ui/            React: App, TopBar/TopMenus, windows (ChestWindow, BinWindow, WorkerInfo, HireWindow,
                   TaskTypeWindow, ForgeOverlay, DayEndBanner, ProcessCard, ItemInfo, Dropdown, Tooltip),
                   icon data (*Icons.ts, orderArt.ts, materialIcons.ts), stationThumbs/treeArt (renders)
  panels/          Dock.tsx + one file per dock section (WorkTab, StoreTab, OrdersTab, BuildTab, GrowTab, WorkersTab)
src/styles/        CSS by area: layout, toolbar, workshop, orders, workers, controls, tree
src/audio/sound.ts synthesized sounds
```

## Conventions

- Rules live in `src/game` and never touch Three.js, React or the DOM (except `save.ts`/`store.ts` for localStorage). UI calls rules via `act((s) => ...)`.
- Every rule change gets a test in the matching `src/game/test/<area>.test.ts`. Randomness goes through the `rng` parameter so tests are deterministic.
- A new field in `GameState`/`Job`/`Worker`/`Station` needs a migration in `save.ts` `load()` (`??=` default inside `version === 1`).
- Hover hints in windows that redraw every tick: `className="has-tip" data-tip="…"` (`ui/Tooltip.tsx`), not `title`.
- No browser `<select>` in game windows: use `ui/Dropdown.tsx`. No name labels over equipment (Ser).
- Player-facing text is Russian; code, comments and identifiers are English. Comments explain why, briefly.
- Setting: harsh, no magic, real metals only. Sandbox, no ending. Forging is hybrid: mini-game for unmastered recipes, automatic for mastered.
- Keep files under ~300 lines: when one grows past that, split it by topic like `state/`.
- Every new feature updates the docs in the same PR, but only where it belongs: its `docs/features/<area>.md` note
  (or a new one, plus a row in the table above), the row in `docs/mechanics.md`, new files in `docs/code-map.md`,
  a recipe in `docs/recipes.md` if it adds a new kind of change. This file changes only for a new area, a new
  folder or a new project-wide rule; keep it under ~6 KB.

## Git and PRs

- Commit author is Ser only. No `Co-Authored-By`, `Claude-Session` or "Generated with Claude Code" lines in commits or PRs.
- PR titles and descriptions in Russian, describing the player-visible change.
- Finished PRs are merged right away (squash) without asking.
