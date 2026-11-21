/**
 * The shapes the Home's charts draw, as numbers a test can read: a figure's sparkline and the
 * range's bars by day. Drawn with react-native-svg, which the app already has, rather than a
 * chart library for two shapes.
 */

/** A sparkline's path across `width` by `height`: the lowest value on the floor, the highest at the top. */
export function sparkPath(series: readonly number[], width: number, height: number): string {
  if (series.length === 0) {
    return '';
  }

  const low = Math.min(...series);
  const span = Math.max(...series) - low;
  const step = series.length > 1 ? width / (series.length - 1) : 0;

  return series
    .map((value, index) => {
      // A flat line sits in the middle, not on the floor, so it reads as steady, not as nothing.
      const y = span === 0 ? height / 2 : height - ((value - low) / span) * height;

      return `${index === 0 ? 'M' : 'L'}${(index * step).toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
}

/** Each day's bar in `height`, the busiest day at full height and a quiet one with none. */
export function barHeights(series: readonly number[], height: number): number[] {
  const most = Math.max(0, ...series);

  return series.map((value) => (most === 0 ? 0 : (value / most) * height));
}
