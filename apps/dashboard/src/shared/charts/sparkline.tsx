const WIDTH = 100;
const HEIGHT = 32;
const TOP_MARGIN = 2;

export type SparklineProps = { values: readonly number[] };

/** A shape, not a reading, so it's plain SVG drawn on the server with nothing to hydrate. */
export function Sparkline({ values }: SparklineProps) {
  if (values.length < 2) {
    return null;
  }

  const highest = Math.max(...values, 1);
  const step = WIDTH / (values.length - 1);
  const line = values
    .map((value, index) => {
      const x = index * step;
      const y = HEIGHT - (value / highest) * (HEIGHT - TOP_MARGIN);

      return `${index === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(' ');

  return (
    <svg
      aria-hidden
      className="h-8 w-full"
      preserveAspectRatio="none"
      viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`}
    >
      <path
        d={`${line} L${String(WIDTH)} ${String(HEIGHT)} L0 ${String(HEIGHT)} Z`}
        fill="var(--accent)"
        fillOpacity={0.1}
      />
      <path
        d={line}
        fill="none"
        stroke="var(--accent)"
        strokeLinejoin="round"
        strokeWidth={1.5}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
