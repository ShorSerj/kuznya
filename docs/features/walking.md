# Walking

Small cells, pathfinding, jams.

Walking (`movement.ts`, Ser): a person takes one small cell, a quarter of a tile (the dashed half-tile lines of the placement
grid), so two pass each other in a one-tile aisle and idle smiths stand up to four to a tile. Positions stay in tile
coordinates (renderers unchanged); inside the file they become cell coordinates (`toCell`: cell c is centred at tile
x = (c - 0.5) / 2). A* runs on cells; equipment still blocks whole tiles. At a station or a seat a smith stands on the tile
centre and so takes all four of its cells; he walks to the nearest of them (`goalCell`) and slides the last quarter tile.
Idle spots and new hires get a cell centre. Jams: re-plan, ask an idle one to step aside, head-on yield, as before.
A helper reaching someone who stands where he goes takes a free cell beside him (`besideSpot`, `tileTaken`).
Planned next (Ser, 2026-12-10): settings, «Взять управление на себя», trade routes.
