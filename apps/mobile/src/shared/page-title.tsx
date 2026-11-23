import { Text } from '@mela/native/text';
import { useCompactTitle } from '@mela/native/ui/compact-bar';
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
      <Text
        accessibilityRole="header"
        className="shrink text-[34px] font-bold leading-[41px] text-foreground"
        numberOfLines={1}
      >
        {title}
      </Text>
      {action}
    </View>
  );
}
