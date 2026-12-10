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

## Station booking

A smith books a station (`job.stationUid`, one smith per station) for each step: the nearest free one of the needed kind, re-picked every tick while none is free. He books only while at the step or waiting for a helper's delivery; while he walks to the stores himself (fetch phase) the booking is dropped, so a free anvil never looks taken (`jobs.ts` stepWorker; test in `workshop.test.ts`). Heating at the only forge is a legitimate queue.

Two stations facing each other share the work tile between them (`canPlace` allows shared work tiles). A station whose work tile (`standSpot`) is the one of another smith's booked station counts as taken too (`freeStation`): otherwise a smith booked the "free" anvil, walked to the tile where someone already worked and stood in a queue. He waits aside instead, and takes a really free anvil as soon as there is one.

Routes: a diagonal step sweeps both corner cells (`tryStep`), so `findPath` treats a smith standing in a corner cell like one in the target cell ('hard' skips it, 'soft' adds cost). Before, a smith at the anvil whose work tile touches a neighbour's retried the same blocked diagonal step for ever beside the one at work.
