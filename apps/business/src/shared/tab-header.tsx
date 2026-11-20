import { Text } from '@mela/native/text';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Chevron } from './chevron';
import { InitialsAvatar } from './initials-avatar';
import { useActiveOrganisation } from './organisations';
import { useCurrentSession } from './session';

type TabHeaderProps = {
  title: string;
  /** Under the title, such as today's date. */
  subtitle?: string;
  /** The tab's one action, beside its title, such as logging an enquiry. */
  action?: ReactNode;
};

/**
 * The top of every tab: the organisation in use, which opens the organisations to switch between,
 * and the account's initials, which open the account sheet (decision 991); then the tab's title.
 */
export function TabHeader({ title, subtitle, action }: TabHeaderProps) {
  const t = useTranslations('header');
  const account = useTranslations('account');
  const router = useRouter();
  const { user } = useCurrentSession();
  const { organisation } = useActiveOrganisation();

  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between gap-3">
        {organisation ? (
          <Pressable
            accessibilityHint={t('switchHint')}
            accessibilityLabel={t('organisation', { name: organisation.name })}
            accessibilityRole="button"
            className="shrink flex-row items-center gap-1"
            hitSlop={8}
            onPress={() => {
              router.push('/organisations');
            }}
          >
            <Text className="shrink text-base font-semibold text-foreground" numberOfLines={1}>
              {organisation.name}
            </Text>
            <Chevron direction="down" />
          </Pressable>
        ) : (
          <View />
        )}
        {user && (
          <Pressable
            accessibilityLabel={account('open')}
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => {
              router.push('/account');
            }}
          >
            <InitialsAvatar name={user.name} size="sm" />
          </Pressable>
        )}
      </View>
      <View className="flex-row items-end justify-between gap-3">
        <View className="shrink gap-0.5">
          <Text accessibilityRole="header" className="text-3xl font-bold text-foreground">
            {title}
          </Text>
          {subtitle !== undefined && <Text className="text-sm text-muted">{subtitle}</Text>}
        </View>
        {action}
      </View>
    </View>
  );
}
