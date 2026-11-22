import type { ReactNode } from 'react';
import Animated, { Easing, FadeInDown } from 'react-native-reanimated';

import { useMotion } from './motion';

/** The most a list of parts staggers: past the sixth, everything arrives together. */
const MOST_STAGGERED = 6;
const STAGGER_MS = 45;

type RevealProps = {
  children: ReactNode;
  /** Its place among parts that arrive one after another, top first. */
  order?: number;
  /** Layout for what it holds, such as the gap between a page's parts. */
  className?: string;
};

/**
 * A page, or a part of one, arriving the first time it opens: up 10 points and in, on doc 04's
 * arrival duration and easing, a beat after any part above it, so the eye reads top to bottom.
 * Only on mount, never on a refresh; Reanimated skips it when the phone asks for reduced motion.
 */
export function Reveal({ children, order = 0, className }: RevealProps) {
  const isMoving = useMotion();

  return (
    <Animated.View
      className={className}
      entering={
        isMoving
          ? FadeInDown.duration(260)
              .delay(Math.min(order, MOST_STAGGERED) * STAGGER_MS)
              .easing(Easing.out(Easing.cubic))
              .withInitialValues({ translateY: 10 })
          : undefined
      }
    >
      {children}
    </Animated.View>
  );
}
