import { Text } from '@mela/native/text';
import { useMotion } from '@mela/native/ui/motion';
import { cn } from 'heroui-native';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useTranslations } from 'use-intl';

import type { LiveState } from './use-live';

const DOTS = {
  live: 'bg-success',
  connecting: 'bg-warning',
  offline: 'bg-muted',
} as const satisfies Record<LiveState, string>;

type LiveLineProps = { live: LiveState };

/**
 * "Live", or why not: a screen that follows the organisation as it changes, while it's open. A
 * small pill beside the page's subtitle, its dot breathing while it's live, so a figure changing
 * by itself isn't a surprise. Still when the phone asks for reduced motion.
 */
export function LiveLine({ live }: LiveLineProps) {
  const t = useTranslations('live');
  const isReduced = useReducedMotion();
  const isMoving = useMotion();
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (live === 'live' && isMoving && !isReduced) {
      pulse.value = withRepeat(
        withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) }),
        -1,
        false,
      );
    } else {
      cancelAnimation(pulse);
      pulse.value = 0;
    }
  }, [isMoving, isReduced, live, pulse]);

  const halo = useAnimatedStyle(() => ({
    opacity: 0.5 * (1 - pulse.value),
    transform: [{ scale: 1 + pulse.value * 1.6 }],
  }));

  return (
    <View
      accessible
      className="h-6 flex-row items-center gap-1.5 self-start rounded-full bg-default px-2.5"
    >
      <View className="size-2 items-center justify-center">
        <Animated.View className={cn('absolute size-2 rounded-full', DOTS[live])} style={halo} />
        <View className={cn('size-2 rounded-full', DOTS[live])} />
      </View>
      <Text className="text-xs font-semibold text-default-foreground">{t(live)}</Text>
    </View>
  );
}
