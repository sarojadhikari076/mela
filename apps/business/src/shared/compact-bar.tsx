import { Text } from '@mela/native/text';
import { useMotion } from '@mela/native/ui/motion';
import { createContext, useContext, useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** How far a tab has scrolled before its large title has gone under the bar, and the bar is in. */
const FADE_FROM = 44;
const FADE_TO = 68;
/** The bar's own height under the status bar, as iOS's navigation bar is. */
const BAR_HEIGHT = 44;

const TitleContext = createContext<((title: string) => void) | null>(null);

/** Where a page frame hears its header's title: `value` is the bar's setter from `useCompactBar`. */
export const CompactTitleProvider = TitleContext.Provider;

/**
 * Tells the page's compact bar the title its large header shows (decision 1015). Called by
 * `TabHeader`, so every tab gets the bar without saying its title twice.
 */
export function useCompactTitle(title: string) {
  const setTitle = useContext(TitleContext);

  useEffect(() => {
    setTitle?.(title);
  }, [setTitle, title]);
}

/**
 * A tab page's compact bar: the page's title and how far it has scrolled, for the frame to wire to
 * its scroll view, and the bar itself to draw over it.
 */
export function useCompactBar() {
  const [title, setTitle] = useState('');
  const { top } = useSafeAreaInsets();
  const scrolled = useSharedValue(0);
  // Plain values for the worklet: React Native's modules can't be copied to the UI thread.
  const inset = Platform.OS === 'ios' ? top : 0;

  return {
    /** The distance scrolled from the top, whatever iOS's automatic insets add. */
    onOffset: (offsetY: number) => {
      'worklet';
      scrolled.value = offsetY + inset;
    },
    setTitle,
    bar: <CompactBar scrolled={scrolled} title={title} />,
  };
}

type CompactBarProps = { title: string; scrolled: SharedValue<number> };

/**
 * The title the large header scrolled away, in iOS's navigation bar size, fading in with a
 * hairline under it once the large title has gone (decision 1015), so content never runs bare
 * under the clock. It catches no touches. iOS only: Android's page already starts under the
 * status bar.
 */
function CompactBar({ title, scrolled }: CompactBarProps) {
  const insets = useSafeAreaInsets();
  const isMoving = useMotion();
  const shown = useAnimatedStyle(() => ({
    opacity: isMoving
      ? interpolate(scrolled.value, [FADE_FROM, FADE_TO], [0, 1], Extrapolation.CLAMP)
      : Number(scrolled.value > FADE_TO),
  }));

  if (Platform.OS !== 'ios' || title === '') {
    return null;
  }

  return (
    <Animated.View
      accessibilityElementsHidden
      className="absolute inset-x-0 top-0 border-separator bg-background"
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[
        { height: insets.top + BAR_HEIGHT, paddingTop: insets.top },
        { borderBottomWidth: StyleSheet.hairlineWidth },
        shown,
      ]}
    >
      <View className="flex-1 items-center justify-center px-16">
        <Text className="text-base font-semibold text-foreground" numberOfLines={1}>
          {title}
        </Text>
      </View>
    </Animated.View>
  );
}
