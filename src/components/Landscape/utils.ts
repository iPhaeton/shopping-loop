export function at(p: readonly (readonly [number, number])[], i: number) {
  return p[Math.min(Math.max(i, 0), p.length - 1)];
}

export function n(v: number) {
  return +v.toFixed(2);
}

/**
 * A smooth curve through `points` (a Catmull-Rom spline, as cubic Béziers), stretched to the real
 * width and moved down by `dy`.
 */
export function smooth(points: readonly (readonly [number, number])[], sx: number, dy: number): string {
  const p = points.map(([x, y]) => [x * sx, y + dy] as const);
  let d = `M${n(p[0][0])},${n(p[0][1])}`;
  for (let i = 0; i < p.length - 1; i++) {
    const [p0, p1, p2, p3] = [at(p, i - 1), at(p, i), at(p, i + 1), at(p, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${n(c1[0])},${n(c1[1])} ${n(c2[0])},${n(c2[1])} ${n(p2[0])},${n(p2[1])}`;
  }
  return d;
}
