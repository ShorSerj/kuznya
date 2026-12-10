# «Мастерская» (build shop) and rest furniture shop

The build window, placement mode, the rest-corner tab.

«Мастерская» (`panels/BuildTab.tsx`) is laid out like a shop: a tall window on the right, six tabs (Инструменты, Магазин,
Декор, Освещение, Лестница, Работники; Магазин, Декор and Лестница say «скоро»), a fixed-height hint box (a card with the chosen item's
picture, size and price while it is placed), then tiles grouped by trade (`GROUPS`: Обработка металла, Столярное дело, Разработка, Хранение with one tile per
material storage). A tile shows the station's own 3D model (`stationThumbs.ts`) and its price; unknown materials are greyed
with no price, unaffordable ones show the price in red. Hovering a tile shows a tooltip left of the panel (name, price,
description). A click starts placing it and the panel stays open: while it is open the scene's host shrinks beside it
(CSS `:has(.window-build)`; `Scene3D.ts` follows host size with a ResizeObserver).
Placement mode draws a white grid (solid tile lines, dashed
half-tile lines), the footprint and work tiles in green (red where it cannot go) and white arrows on the work tiles that
point the way the smith faces the station (`edit3d.ts`).
Tab «Работники» (`BuildTab.tsx` REST_GROUPS) sells the rest corner: «Места» (bench 50 +2 seats, stool 200 +1, bench with a back
400 +3, armchair 800 +1; pouf and sofa greyed «скоро») and «Еда и напитки» (bread basket 500, feast table 1000; banquet greyed).
Food is furniture only (Ser OK'd: there is no food resource), it adds comfort. A seat tile shows «+N» and a little person; the
tooltip adds «(Уровень комфорта: N)». The footer keeps «Переставить» and
«Разобрать» (the list of equipment replaces the tiles until «Назад к покупке»).
Tab «Освещение» (Ser asked: the forge was too dark) sells light fixtures, one tile each: candle on a block 60 (reach 3 tiles),
torch in a stand 100 (4), lantern on a post 120 (4), oil lamp on a stand 180 (5), floor candelabrum 200 (6). They are furnishing
like the rest corner (`isFurnishing`): no work line, any number, taken down freely, no effect on the rules. Each one carries a real
warm PointLight at its flame (no shadows: point-light shadows cost six renders each) that flickers on its own beat; the tooltip
says «(Светит на N клеток)». While a fixture is placed or moved, a yellow circle on the floor (`edit3d.ts` reach)
shows where its light reaches: radius = `light`, the PointLight's cut-off distance. The scene's base fill (HemisphereLight in `Scene3D.ts`) was raised at the same time.

## «Строительство»: walls, doors, windows (Ser's sample)

Two red bookmark tabs stick out left of the window (`WallsTab.tsx` SideTabs): the anvil is the equipment shop above, the
bricks open «Строительство» with tabs «Построить», «Верхняя стена», «Нижняя стена», «Пол» (the last three «скоро»).
«Построить» sells wall segments: the X (take a wall down, half its price back), «Стена» 50, «Стена с дверью» 80,
«Стена с окном» 70 (`data.ts` WALL_DEFS). A tile turns on wall mode (`EditMode` `wall`), which stays on until Esc or a right click.

The plot is 7×6 «огромные клетки» (blocks of 4×4 tiles, `BLOCK`, `PLOT_W/H`; row 0 is the street behind), all of it
open to equipment and workers from the start (Ser: walls are only for the look and passages, any can come down, even all).
One segment lies on one block edge (`state/walls.ts`, keys `h{i},{j}` / `v{i},{j}`, `GameState.walls`). Walls and windows
stop walkers, doors don't (`movement.ts` crossOk). Rules: no wall through equipment or its work row; a wall or window may not
shut equipment off from the workers (a door may; `staysTogether`); equipment goes only where the workers can walk
(`reachable`). A new game (and an old save, `giveWalls`) starts walled round 4×2 blocks: the old hall two tiles wider, the
pickup window moved to the new right wall (x 15), a window in the back wall, a door in the front one. The pickup window sits
against a plain wall; it can be moved («Переставить») to another plain wall, and its wall can't be changed or taken down.
«Верхняя стена», «Нижняя стена» are «скоро».

Scene: the ground (`walls3d.ts` Building3D) is flags where walls close in (`enclosedBlocks`, only the look), cobbles elsewhere. Wall pieces: stone plinth, plaster,
timber frame; a door stands ajar, a window is glazed. Every wall is full height: Ser does not want them cut away (the
camera turns). One corner post per node, shared by the walls meeting there, and the top beam stands proud of the plaster:
coplanar faces flickered. Walls take no shadows (grazing sun drew stair-steps); the sun's shadow box covers the plot. In wall mode the scene shows the tile grid and bold 4×4 block lines (`wallEdit3d.ts`); the edge
under the pointer (wall face first, then floor) gets a green or red ghost, or a red X to take down; the hint box says why not.
The camera starts over the middle of the walled part (or the plot) and zooms out far enough to see the whole plot.

«Пол» (Ser: purely decorative): coverings laid on a whole block (4×4 tiles) at a time. `data.ts` FLOOR_DEFS: «Дощатый пол» 20,
«Тёмные доски» 35, «Булыжник» 25, «Каменные плиты» 30, «Светлая плитка» 40; SOON_FLOORS (checker, slate, basalt, brick) are
greyed «скоро». The X tile takes one up (half the price back). A covering replaces the one under it; `state/floors.ts`
layFloor/removeFloor, `GameState.floors` (block `i,j` -> kind; old saves get `{}`). Nothing in the rules reads it. The mode
stays on until Esc (`EditMode` `floor`); the block under the pointer is green/red (`wallEdit3d.ts` FloorGhost). In the scene
`floorModels.ts` floorPatch builds a block as one instanced mesh just over the ground, and the same code draws the tile
pictures from above (`stationThumbs.ts` floorThumb).
