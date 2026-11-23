import { Screen } from '@mela/native/screen';
import { Reveal } from '@mela/native/ui/reveal';
import type { ReactElement, ReactNode } from 'react';
import { Platform, type RefreshControlProps } from 'react-native';
import Animated, { useAnimatedScrollHandler } from 'react-native-reanimated';

import { CompactTitleProvider, useCompactBar } from './compact-bar';

type TabScrollProps = {
  children: ReactNode;
  refreshControl?: ReactElement<RefreshControlProps>;
};

/**
 * A tab's page (decision 1015): 20 points from the screen's edges, as iOS's own large-title
 * screens sit, and 24 between its parts, arriving together the first time it opens. A part that
 * has nothing to say renders nothing and takes no gap. As its large title scrolls away, a compact
 * bar takes the title, as iOS's navigation bar does. It scrolls under iOS's floating tab bar and
 * status bar and clear of both at its ends: UIKit's automatic insets do that on iOS. Android's tab
 * bar sits below the page, so there the page keeps clear of the status bar itself (decision 995).
 */
export function TabScroll({ children, refreshControl }: TabScrollProps) {
  const compact = useCompactBar();
  // Only the worklet goes to the UI thread: the bar's element can't be copied there.
  const { onOffset } = compact;
  const onScroll = useAnimatedScrollHandler((event) => {
    onOffset(event.contentOffset.y);
  });

  return (
    <Screen edges={Platform.OS === 'ios' ? ['left', 'right'] : ['top', 'left', 'right']}>
      <CompactTitleProvider value={compact.setTitle}>
        <Animated.ScrollView
          contentContainerClassName="px-5 pb-6 pt-2"
          contentInsetAdjustmentBehavior="automatic"
          onScroll={onScroll}
          refreshControl={refreshControl}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
        >
          <Reveal className="gap-6">{children}</Reveal>
        </Animated.ScrollView>
      </CompactTitleProvider>
      {compact.bar}
    </Screen>
  );
}
