import { useThemeColor } from 'heroui-native';
import Svg, { Path } from 'react-native-svg';

import { barHeights, sparkPath } from './chart-shape';

type SparklineProps = {
  series: readonly number[];
  /** Wider beside the headline figure, narrower in a card that shares its row. */
  width?: number;
};

const SPARK_HEIGHT = 28;

/** A figure's days at a glance, in the accent colour; the figure beside it says the number. */
export function Sparkline({ series, width = 96 }: SparklineProps) {
  const accent = useThemeColor('accent');

  return (
    <Svg
      accessibilityElementsHidden
      height={SPARK_HEIGHT}
      importantForAccessibility="no-hide-descendants"
      viewBox={`-1 -1 ${String(width + 2)} ${String(SPARK_HEIGHT + 2)}`}
      width={width}
    >
      <Path
        d={sparkPath(series, width, SPARK_HEIGHT)}
        fill="none"
        stroke={accent}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
      />
    </Svg>
  );
}

type SalesBarsProps = {
  /** Each day of the range with its figure, quiet days as zero. */
  days: readonly { date: string; value: number }[];
  /** What VoiceOver and TalkBack say for the whole chart, as a sighted reader takes it in. */
  label: string;
};

const BARS = { height: 120, width: 100 };

/** The range's days as bars, each day's share of the busiest; quiet days are a thin floor. */
export function SalesBars({ days, label }: SalesBarsProps) {
  const accent = useThemeColor('accent');
  const quiet = useThemeColor('separator');
  const step = days.length === 0 ? 0 : BARS.width / days.length;
  const heights = barHeights(
    days.map(({ value }) => value),
    BARS.height,
  );

  return (
    <Svg
      accessibilityLabel={label}
      accessibilityRole="image"
      accessible
      height={BARS.height}
      preserveAspectRatio="none"
      viewBox={`0 0 ${String(BARS.width)} ${String(BARS.height)}`}
      width="100%"
    >
      {days.map(({ date }, index) => {
        // A quiet day keeps a sliver, so the range's length still reads.
        const height = Math.max(heights[index] ?? 0, 1);

        const width = step * 0.8;
        const left = index * step + step * 0.1;

        return (
          <Path
            d={`M${left.toFixed(2)} ${String(BARS.height)}v${(-height).toFixed(2)}h${width.toFixed(2)}v${height.toFixed(2)}z`}
            fill={height > 1 ? accent : quiet}
            key={date}
          />
        );
      })}
    </Svg>
  );
}
