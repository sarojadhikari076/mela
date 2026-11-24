import { BlurView } from 'expo-blur';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useMotion } from './motion';

/** How blurred the page gets behind a form sheet, at its fullest. */
const BLUR = 24;

/** The blur's rise as a sheet comes up, and its fall, a little quicker, as it goes. */
const IN_MS = 320;
const OUT_MS = 220;

const AnimatedBlurView = Animated.createAnimatedComponent(BlurView);

type SheetBackdropProps = {
  /** Whether a short form's sheet is over the app now. */
  isShown: boolean;
};

/**
 * The page blurred behind a short form's sheet (decision 1082), as `BLURRED_BACKDROP` (in
 * `picker-sheet`) blurs it behind a picker's. A form sheet is the router's own iOS sheet, which only dims, so this lies
 * over the whole app, under the sheet and its dimming, and blurs in as the sheet rises and out as
 * it goes. It's drawn only while it shows. Android keeps its scrim, as Material's sheets do.
 */
export function SheetBackdrop({ isShown }: SheetBackdropProps) {
  const hasMotion = useMotion();
  const intensity = useSharedValue(0);
  const [isDrawn, setIsDrawn] = useState(isShown);

  if (isShown && !isDrawn) {
    setIsDrawn(true);
  }

  useEffect(() => {
    const duration = hasMotion ? (isShown ? IN_MS : OUT_MS) : 0;

    intensity.value = withTiming(isShown ? BLUR : 0, {
      duration,
      easing: Easing.out(Easing.cubic),
    });

    if (isShown) {
      return undefined;
    }

    // Gone once it has faded, so nothing blurs the app between sheets.
    const goes = setTimeout(() => {
      setIsDrawn(false);
    }, duration);

    return () => {
      clearTimeout(goes);
    };
  }, [hasMotion, intensity, isShown]);

  const animatedProps = useAnimatedProps(() => ({ intensity: intensity.value }));

  if (Platform.OS !== 'ios' || !isDrawn) {
    return null;
  }

  return (
    <AnimatedBlurView
      accessibilityElementsHidden
      animatedProps={animatedProps}
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      tint="systemUltraThinMaterial"
    />
  );
}
