import * as Haptics from 'expo-haptics';
import { useThemeColor } from 'heroui-native';
import { useId, useState } from 'react';
import { View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { monotonePath, plot } from './curve';
import type { IconTone } from './icon';
import { useMotion } from './motion';

/** The doc 04 duration for a chart drawing to its values: once, on arrival. */
const DRAW_MS = 460;

/** A chart drawing in once, as it first appears, unless motion is off. */
function useDrawIn() {
  return useMotion() ? FadeIn.duration(DRAW_MS) : undefined;
}

/** An SVG id from React's, whose colons a `url(#…)` reference can't hold. */
function useSvgId(prefix: string) {
  return `${prefix}${useId().replaceAll(/[^a-zA-Z0-9]/g, '')}`;
}

function useWidth() {
  const [width, setWidth] = useState(0);

  return {
    width,
    onLayout: ({ nativeEvent }: LayoutChangeEvent) => {
      setWidth(Math.round(nativeEvent.layout.width));
    },
  };
}

type SparklineProps = {
  series: readonly number[];
  height?: number;
  /** The trend's colour: success up, danger down, muted with nothing to compare. */
  tone?: IconTone;
};

/**
 * A figure's days at a glance, filling the width it's given: a smooth line with its area fading
 * under it, as HeroUI Pro's KPI draws one. The figure beside it says the number, so it's hidden
 * from screen readers.
 */
export function Sparkline({ series, height = 40, tone = 'accent' }: SparklineProps) {
  const color = useThemeColor(tone);
  const drawIn = useDrawIn();
  const fill = useSvgId('spark');
  const { width, onLayout } = useWidth();
  const points = plot(series, width, height, 2);
  const line = monotonePath(points);
  const last = points.at(-1);
  const area = last && points[0] ? `${line}L${last.x} ${height}L${points[0].x} ${height}Z` : '';

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={onLayout}
      style={{ height }}
    >
      {width > 0 && series.length > 1 && (
        <Animated.View entering={drawIn}>
          <Svg height={height} width={width}>
            <Defs>
              <LinearGradient id={fill} x1="0" x2="0" y1="0" y2="1">
                <Stop offset="0" stopColor={color} stopOpacity={0.22} />
                <Stop offset="1" stopColor={color} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Path d={area} fill={`url(#${fill})`} />
            <Path
              d={line}
              fill="none"
              stroke={color}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
            />
          </Svg>
        </Animated.View>
      )}
    </View>
  );
}

type BarChartProps = {
  values: readonly number[];
  /** The bar a finger is on, or the latest busy day before anyone touches it. */
  selected: number;
  onSelect: (index: number) => void;
  height?: number;
  /** What VoiceOver and TalkBack say for the whole chart, as a sighted reader takes it in. */
  accessibilityLabel: string;
};

const BAR_GAP = 0.28;

/**
 * Days as bars with rounded tops, the one under a finger in the accent and the rest a quiet grey,
 * so a reader can run a thumb along the range and read each day above it (decision 1015). Quiet
 * days keep a sliver on the floor, so the range's length still reads. Only a touch that starts on
 * the bars scrubs them, and a drag up or down still scrolls the page: the chart lets go when the
 * page asks, and never takes a scroll that passes over it.
 */
export function BarChart({
  values,
  selected,
  onSelect,
  height = 140,
  accessibilityLabel,
}: BarChartProps) {
  const [accent, rest, quiet] = useThemeColor(['accent', 'foreground', 'separator']);
  const drawIn = useDrawIn();
  const { width, onLayout } = useWidth();
  const max = Math.max(0, ...values);
  const step = values.length === 0 ? 0 : width / values.length;
  const bar = Math.max(step * (1 - BAR_GAP), 1);
  const radius = Math.min(4, bar / 2);

  const pick = (event: GestureResponderEvent) => {
    if (step === 0) {
      return;
    }

    const index = Math.min(
      values.length - 1,
      Math.max(0, Math.floor(event.nativeEvent.locationX / step)),
    );

    if (index !== selected) {
      void Haptics.selectionAsync();
      onSelect(index);
    }
  };

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="image"
      accessible
      onLayout={onLayout}
      onResponderGrant={pick}
      onResponderMove={pick}
      onResponderTerminationRequest={() => true}
      onStartShouldSetResponder={() => true}
      style={{ height }}
    >
      {width > 0 && (
        <Animated.View entering={drawIn}>
          <Svg height={height} width={width}>
            {values.map((value, index) => {
              const left = index * step + (step - bar) / 2;
              const tall = max === 0 ? 0 : (Math.max(0, value) / max) * (height - 2);

              if (tall < 2) {
                return <Path d={`M${left} ${height}v-2h${bar}v2z`} fill={quiet} key={index} />;
              }

              const top = height - tall;
              const r = Math.min(radius, tall / 2);

              return (
                <Path
                  d={
                    `M${left} ${height}V${top + r}Q${left} ${top} ${left + r} ${top}` +
                    `H${left + bar - r}Q${left + bar} ${top} ${left + bar} ${top + r}V${height}Z`
                  }
                  fill={index === selected ? accent : rest}
                  fillOpacity={index === selected ? 1 : 0.12}
                  key={index}
                />
              );
            })}
          </Svg>
        </Animated.View>
      )}
    </View>
  );
}
