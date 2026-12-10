# Forging chain

Steps of forged items: forge, anvil, barrel, cold edge.

Forged items go forge -> anvil -> (barrel) -> anvil -> workbench, as in a real copper/bronze smithy: `heat(n)` at the forge,
`forge()` on the anvil (quality decided), `cool` in the water barrel (`optional`; without a barrel the next step waits `AIR_COOL`
on air), `coldEdge()` cold hammering that work-hardens the edge (+1 grade, `HARDEN_CRACK` chance of −1). Copper and bronze are
not hardened by quenching: real quench and temper come with steel. Every step has a `label`; real-life text lives in `process.ts`.
