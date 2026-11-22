import { Screen } from '@mela/native/screen';
import { Reveal } from '@mela/native/ui/reveal';
import type { ReactElement, ReactNode } from 'react';
import { Platform, ScrollView, type RefreshControlProps } from 'react-native';

type TabScrollProps = {
  children: ReactNode;
  refreshControl?: ReactElement<RefreshControlProps>;
};

/**
 * A tab's page (decision 1015): 20 points from the screen's edges, as iOS's own large-title
 * screens sit, and 28 between its parts, arriving together the first time it opens. A part that
 * has nothing to say renders nothing and takes no gap. It scrolls under iOS's floating tab bar and
 * status bar and clear of both at its ends: UIKit's automatic insets do that on iOS. Android's tab
 * bar sits below the page, so there the page keeps clear of the status bar itself (decision 995).
 */
export function TabScroll({ children, refreshControl }: TabScrollProps) {
  return (
    <Screen edges={Platform.OS === 'ios' ? ['left', 'right'] : ['top', 'left', 'right']}>
      <ScrollView
        contentContainerClassName="px-5 pb-12 pt-2"
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={refreshControl}
        showsVerticalScrollIndicator={false}
      >
        <Reveal className="gap-7">{children}</Reveal>
      </ScrollView>
    </Screen>
  );
}
