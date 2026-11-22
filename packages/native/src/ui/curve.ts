/** A point on a chart, in the chart's own points, `y` down from its top. */
export type Point = { x: number; y: number };

const format = (value: number) => (Math.round(value * 100) / 100).toString();

/**
 * A smooth line through every point that never overshoots them: a monotone cubic (Fritsch and
 * Carlson's), so a quiet day between two busy ones dips to its own value rather than below zero,
 * and a peak is drawn where it is, not past it. An SVG path, `M` then one `C` per gap.
 */
export function monotonePath(points: readonly Point[]): string {
  const [first] = points;

  if (first === undefined) {
    return '';
  }

  if (points.length === 1) {
    return `M${format(first.x)} ${format(first.y)}`;
  }

  const count = points.length;
  const gaps = points.slice(1).map((point, index) => {
    const from = points[index] ?? point;
    const dx = point.x - from.x;

    return { dx, slope: dx === 0 ? 0 : (point.y - from.y) / dx };
  });

  // Each point's tangent: the gaps' mean, or flat at a peak or a trough.
  const tangents = points.map((_, index) => {
    const before = gaps[index - 1]?.slope;
    const after = gaps[index]?.slope;

    if (before === undefined) {
      return after ?? 0;
    }

    if (after === undefined) {
      return before;
    }

    return before * after <= 0 ? 0 : (before + after) / 2;
  });

  // Fritsch–Carlson: shorten tangents that would carry the curve past its neighbours.
  gaps.forEach(({ slope }, index) => {
    if (slope === 0) {
      tangents[index] = 0;
      tangents[index + 1] = 0;

      return;
    }

    const a = (tangents[index] ?? 0) / slope;
    const b = (tangents[index + 1] ?? 0) / slope;
    const length = a * a + b * b;

    if (length > 9) {
      const scale = 3 / Math.sqrt(length);

      tangents[index] = scale * a * slope;
      tangents[index + 1] = scale * b * slope;
    }
  });

  let path = `M${format(first.x)} ${format(first.y)}`;

  for (let index = 0; index < count - 1; index += 1) {
    const from = points[index] ?? first;
    const to = points[index + 1] ?? from;
    const third = (to.x - from.x) / 3;

    path +=
      `C${format(from.x + third)} ${format(from.y + (tangents[index] ?? 0) * third)} ` +
      `${format(to.x - third)} ${format(to.y - (tangents[index + 1] ?? 0) * third)} ` +
      `${format(to.x)} ${format(to.y)}`;
  }

  return path;
}

/**
 * A series laid across a box: evenly spaced, the largest value at the top and zero at the bottom,
 * inset by `pad` so a stroke at either end isn't cut in half. A flat or empty series lies on the
 * floor.
 */
export function plot(series: readonly number[], width: number, height: number, pad = 2): Point[] {
  const max = Math.max(0, ...series);
  const step = series.length > 1 ? (width - pad * 2) / (series.length - 1) : 0;
  const usable = height - pad * 2;

  return series.map((value, index) => ({
    x: pad + index * step,
    y: pad + usable - (max === 0 ? 0 : (Math.max(0, value) / max) * usable),
  }));
}
