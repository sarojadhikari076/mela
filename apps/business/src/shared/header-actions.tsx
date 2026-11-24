import { ICONS, type IconName } from '@mela/native/ui/icon';
import { Stack } from 'expo-router';
import { useThemeColor } from 'heroui-native';
import { Platform } from 'react-native';
import { useTranslations } from 'use-intl';

export type HeaderAction = {
  /** What it does, said by VoiceOver and TalkBack, and shown in the menu. */
  label: string;
  icon: IconName;
  onPress: () => void;
  isDestructive?: boolean;
};

type HeaderActionsProps = {
  /** The page's one action, as a symbol in the bar: "+" to add, as iOS's own lists add one. */
  primary?: HeaderAction;
  /** Anything else the page does, in a menu behind an ellipsis: export, import, share. */
  more?: readonly HeaderAction[];
};

/**
 * A pushed page's actions in its bar (decision 1080), as iOS's Mail, Notes and Reminders put them:
 * the one thing the page is for as a symbol in the accent, everything else in a menu, so a page's
 * list starts at the top rather than under a full-width red button. On iOS 26 they sit in the
 * bar's own glass. A page sheet keeps Cancel at the start; these go at the end.
 */
export function HeaderActions({ primary, more = [] }: HeaderActionsProps) {
  const t = useTranslations('header');
  const accent = useThemeColor('accent');
  const symbol = (name: IconName) => (Platform.OS === 'ios' ? ICONS[name].ios : undefined);

  if (primary === undefined && more.length === 0) {
    return null;
  }

  return (
    <Stack.Toolbar placement="right">
      {more.length > 0 && (
        <Stack.Toolbar.Menu accessibilityLabel={t('more')} icon="ellipsis">
          {more.map((action) => (
            <Stack.Toolbar.MenuAction
              destructive={action.isDestructive}
              icon={symbol(action.icon)}
              key={action.label}
              onPress={action.onPress}
            >
              {action.label}
            </Stack.Toolbar.MenuAction>
          ))}
        </Stack.Toolbar.Menu>
      )}
      {primary !== undefined && (
        <Stack.Toolbar.Button
          accessibilityLabel={primary.label}
          icon={symbol(primary.icon)}
          onPress={primary.onPress}
          tintColor={accent}
        >
          {Platform.OS === 'ios' ? undefined : primary.label}
        </Stack.Toolbar.Button>
      )}
    </Stack.Toolbar>
  );
}
