/**
 * Renders a 16x16 character grid as crisp pixel-art SVG markup.
 * Each row is a 16-char string; '.' is transparent, every other char is looked
 * up in `palette`. Horizontal runs of one colour merge into a single <rect>.
 */
export function pixelSvg(rows: readonly string[], palette: Readonly<Record<string, string>>): string {
  const rects: string[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row.charAt(x);
      let end = x + 1;
      while (end < row.length && row.charAt(end) === ch) end++;
      if (ch !== '.') {
        const fill = palette[ch];
        if (fill === undefined) throw new Error(`pixelSvg: no colour for '${ch}'`);
        rects.push(`<rect x="${x}" y="${y}" width="${end - x}" height="1" fill="${fill}"/>`);
      }
      x = end;
    }
  });
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" ' +
    `shape-rendering="crispEdges" aria-hidden="true">${rects.join('')}</svg>`
  );
}
