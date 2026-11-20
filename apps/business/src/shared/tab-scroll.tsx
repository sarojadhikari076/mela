import { Screen } from '@mela/native/screen';
import type { ReactElement, ReactNode } from 'react';
import { Platform, ScrollView, type RefreshControlProps } from 'react-native';

type TabScrollProps = {
  children: ReactNode;
  refreshControl?: ReactElement<RefreshControlProps>;
};

/**
 * A tab's page, scrolling under iOS's floating tab bar and status bar and clear of both at its
 * ends: UIKit's automatic insets do that on iOS. Android's tab bar sits below the page, so there
 * the page keeps clear of the status bar itself (decision 995).
 */
export function TabScroll({ children, refreshControl }: TabScrollProps) {
  return (
    <Screen edges={Platform.OS === 'ios' ? ['left', 'right'] : ['top', 'left', 'right']}>
      <ScrollView
        contentContainerClassName="gap-6 p-6"
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={refreshControl}
      >
        {children}
      </ScrollView>
    </Screen>
  );
}
