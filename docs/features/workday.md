# Working day, rest, seats, comfort

09:00–19:00 day, end of day, sitting, comfort.

Working day (`state/workday.ts`, Ser's sample): a game day is 09:00–19:00 in `DAY_SECONDS` (600 s, 10 min; order timers `ORDER_EVERY`/`OFFER_TTL`/`URGENT_TTL` scale with it via `DAY_SCALE`, wages stay per day; `TopBar.tsx` clockText).
At 19:00 `sim.ts` endDay stops the clock (`s.dayOver`; orders and deadlines wait too). A job not begun (fetching, or materials
not yet in the fire: `jobStarted`) goes back to its queue with its materials (`putJobBack`); a begun piece is finished and put
in the chest. No new jobs after 19:00. A smith with no job, at any hour, walks to the nearest free seat and sits (`rest`,
`Worker.seat`, state `resting`; with no free seat he stands near the seats, also `resting`). `DayEndBanner.tsx` greys
«Начать следующий день» until everyone is `offDuty`; `startNextDay` jumps to 09:00 of the next day and pays wages (payWages
→ mood once). Seats (`STATION_DEFS` seats/comfort, `SEAT_KINDS`/`FOOD_KINDS`, `isSeat`/`isRestKind`) are one tile deep:
the seat fills the back half, the front half is the gap to sit (Ser's sample), so rest furniture has no work line
(`layout.ts` tilesOf front empty), seat tiles are walkable (`movement.ts` bodyTiles skips them, frontTiles counts them so
nobody idles there); `edit3d.ts` draws the green strip and arrows on that half; `smith3d.ts` sits him (legs forward, moved
onto the seat). Hiring needs a free seat (`hiring.ts` noSeatForHire, Ser: «Купите скамьи»); the last seats everyone needs
cannot be taken down. Comfort (`restComfort`: best seat + food, up to `COMFORT_MAX`) adds `MOOD_PER_COMFORT` per point to
`moodTarget`; fewer seats than workers costs `MOOD_NO_SEAT`. New games have one bench (`DEFAULT_LAYOUT`, left wall);
`load()` gives old saves benches with a seat for everyone (`giveBench`).

## Why he sits («Сейчас: …»)

A resting worker's activity line says why he has no job (`activity.ts` restReason): the day is over, the queue is empty, queued jobs wait for materials (names what is short, e.g. coal for smelting), or the rest is not his kind of work (a helper smelts, or his work rules). Tests: `test/workday.test.ts`.
