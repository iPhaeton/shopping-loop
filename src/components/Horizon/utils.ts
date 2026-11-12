import { HILL_EDGE } from './constants';

export function at(sx: number, dy: number, i: number) {
  return `${+(HILL_EDGE[i] * sx).toFixed(2)},${HILL_EDGE[i + 1] + dy}`;
}

/** {@link HILL_EDGE} as SVG path data, its x stretched by `sx` and its y moved down by `dy`. */
export function hillEdge(sx: number, dy = 0): string {
  let d = `M${at(sx, dy, 0)}`;
  for (let i = 2; i < HILL_EDGE.length; i += 6) d += ` C${at(sx, dy, i)} ${at(sx, dy, i + 2)} ${at(sx, dy, i + 4)}`;
  return d;
}
