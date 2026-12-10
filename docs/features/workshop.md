# «Мастерская» (build shop) and rest furniture shop

The build window, placement mode, the rest-corner tab.

«Мастерская» (`panels/BuildTab.tsx`) is laid out like a shop: a tall window on the right, six tabs (Инструменты, Магазин,
Декор, Освещение, Лестница, Работники; the middle four say «скоро»), a fixed-height hint box (a card with the chosen item's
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
