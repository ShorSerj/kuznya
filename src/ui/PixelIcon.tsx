// Pixel icons drawn as SVG squares: no image files, crisp at any size.

/** Letters map to colours in the icon's palette, '.' is empty. */
export type Icon = { rows: string[]; pal: Record<string, string> };

export function PixelIcon({ icon, className = 'res-icon' }: { icon: Icon; className?: string }) {
  const rects = [];
  const h = icon.rows.length;
  const w = icon.rows[0].length;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const fill = icon.pal[icon.rows[y][x]];
      if (fill) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={fill} />);
    }
  }
  return (
    <svg className={className} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" aria-hidden>
      {rects}
    </svg>
  );
}
