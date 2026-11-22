import { cn } from 'heroui-native';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useMotion } from './motion';

type ProgressBarProps = {
  /** From 0 to 1; anything outside is held to the ends. */
  value: number;
  /** What it measures, in words, such as "246 of 400 sold". */
  accessibilityLabel: string;
  tone?: 'accent' | 'success' | 'warning' | 'danger';
  className?: string;
};

const FILLS = {
  accent: 'bg-accent',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
} as const;

/**
 * How far along something is, such as an event's tickets sold: a thin rounded track with its fill
 * drawing to the value once, on doc 04's deliberate duration, as a bar drawing to a quantity does.
 * Reduced motion gets the value at once, from Reanimated's own check.
 */
export function ProgressBar({
  value,
  accessibilityLabel,
  tone = 'accent',
  className,
}: ProgressBarProps) {
  const share = Math.min(1, Math.max(0, value));
  const isMoving = useMotion();
  const progress = useSharedValue(isMoving ? 0 : share);

  useEffect(() => {
    progress.value = isMoving
      ? withTiming(share, { duration: 460, easing: Easing.out(Easing.cubic) })
      : share;
  }, [isMoving, progress, share]);

  const fill = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(share * 100) }}
      accessible
      className={cn('h-1.5 overflow-hidden rounded-full bg-default', className)}
    >
      <Animated.View className={cn('h-full rounded-full', FILLS[tone])} style={fill} />
    </View>
  );
}
