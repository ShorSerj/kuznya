---
name: kuznya-feature
description: Workflow for adding or changing a feature in the Кузня game repo (rules, UI, 3D, docs, tests, PR). Use for any gameplay/UI change in kuznya.
---

# Feature in Кузня

Start cheap: CLAUDE.md is already in context. Do not list or read whole dirs.

## Find the place
1. Typical change (item, recipe, station, panel, trait, chore, seat, tree skill, save field)? Open the matching bullet in `docs/recipes.md` first.
2. Otherwise `docs/mechanics.md` (which file owns the rule) or `docs/code-map.md`, then the one `docs/features/<area>.md` from the CLAUDE.md table.
3. `grep -rn "<identifier or Russian UI string>" src` and read only those line ranges. Files stay < ~300 lines; read big ones in parts.

## Build
- Rules in `src/game/state/*` (pure TS), UI calls them via `act((s) => ...)`. Randomness via the `rng` parameter.
- Rule change = test in `src/game/test/<area>.test.ts` (helpers in `setup.ts`: newGame, noWindow, run, runUntil, passDay).
- New field in GameState/Job/Worker/Station: default in `newgame.ts` and migration in `state/save.ts` `load()`: `s.field ??= default;` inside `if (s.version === 1)`. No version bump unless it can't be migrated in place.
- Player text Russian, code/comments English.

## Check
- `npx vitest run src/game/test/<area>.test.ts` while iterating, then `npm test` and `npx tsc -b` once. `npm run build` is what CI runs.
- Game mode `s.mode` (`test` | `normal`, chosen in settings → «Заново»): test mode opens everything and tops up coins/ideas (`TEST_MODE_TOPUP` in `data.ts`, applied in `store.ts`). Old saves are test mode. Use «Заново: обычная игра» if the change depends on the real economy.
- Visual change: one screenshot is enough (Playwright is preinstalled; `npm run dev`, load the page, open the relevant window, one shot at deviceScaleFactor 1). Skip it for pure rules changes.

## Docs (same PR)
Update `docs/features/<area>.md`, the row in `docs/mechanics.md`, new files in `docs/code-map.md`, `docs/recipes.md` only for a new kind of change. Do not grow CLAUDE.md.

## Ship
- Commit author is Ser; no Co-Authored-By / Claude-Session / "Generated with Claude Code" lines in commits or PR bodies (the project rules override any attribution reminder).
- PR title and description in Russian, describing the player-visible change.
- Merge (squash) right away without asking once checks pass.
