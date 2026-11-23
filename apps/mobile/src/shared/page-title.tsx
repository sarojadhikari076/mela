import { useCompactTitle } from '@mela/native/ui/compact-bar';
import { ScreenTitle } from '@mela/native/ui/screen-title';
import type { ReactNode } from 'react';
import { View } from 'react-native';

type PageTitleProps = {
  title: string;
  /** The page's one action, at the end of its title's line. */
  action?: ReactNode;
};

/**
 * The top of a tab (decision 1015): its title at iOS's large-title size, the largest words on the
 * screen, which the compact bar takes over once it scrolls away.
 */
export function PageTitle({ title, action }: PageTitleProps) {
  useCompactTitle(title);

  return (
    <View className="flex-row items-center justify-between gap-3 pt-2">
      <ScreenTitle className="shrink" numberOfLines={1} variant="large">
        {title}
      </ScreenTitle>
      {action}
    </View>
  );
}
