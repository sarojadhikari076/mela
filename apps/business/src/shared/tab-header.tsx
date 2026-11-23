import { initials } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { useCompactTitle } from '@mela/native/ui/compact-bar';
import { Icon, type IconName } from '@mela/native/ui/icon';
import { InitialsAvatar } from '@mela/native/ui/initials-avatar';
import { useRouter } from 'expo-router';
import { cn, PressableFeedback } from 'heroui-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { useActiveOrganisation } from './organisations';
import { useCurrentSession } from './session';

type TabHeaderProps = {
  title: string;
  /** Over the title, such as today's date: what the page is of. */
  subtitle?: string;
  /** Beside the subtitle: how the page stands, such as following live. */
  status?: ReactNode;
  /** The tab's one action, beside its title, such as logging an enquiry. */
  action?: ReactNode;
};

/**
 * The top of every tab (decision 1015). The organisation in use is a pill with its initials, which
 * opens the organisations to switch between, and the account is a round avatar, which opens the
 * account sheet (decision 991). Under them, what the page is of in a small muted line, then the
 * page's title at iOS's large-title size, the largest words on the screen, with its one action
 * at its end.
 */
export function TabHeader({ title, subtitle, status, action }: TabHeaderProps) {
  useCompactTitle(title);

  return (
    <View className="gap-4">
      <View className="flex-row items-center justify-between gap-3">
        <OrganisationPill />
        <AccountButton />
      </View>
      <View className="gap-1">
        {(subtitle !== undefined || status !== undefined) && (
          <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
            {subtitle !== undefined && (
              <Text className="text-sm font-medium text-muted">{subtitle}</Text>
            )}
            {status}
          </View>
        )}
        {/* The action centred on the title's own line, not on the title and subtitle together. */}
        <View className="flex-row items-center justify-between gap-3">
          <Text
            accessibilityRole="header"
            className="shrink text-[28px] font-bold leading-[34px] text-foreground"
            numberOfLines={1}
          >
            {title}
          </Text>
          {action}
        </View>
      </View>
    </View>
  );
}

/** The organisation in use, which opens the others to switch to. */
function OrganisationPill() {
  const t = useTranslations('header');
  const router = useRouter();
  const { organisation } = useActiveOrganisation();

  if (!organisation) {
    return <View />;
  }

  return (
    <PressableFeedback
      accessibilityHint={t('switchHint')}
      accessibilityLabel={t('organisation', { name: organisation.name })}
      accessibilityRole="button"
      animation={{ scale: { value: 0.97 } }}
      className="h-8 shrink flex-row items-center gap-2 rounded-full bg-default pl-1 pr-3"
      hitSlop={6}
      onPress={() => {
        router.push('/organisations');
      }}
    >
      <View className="size-6 items-center justify-center rounded-full bg-foreground">
        <Text className="text-[10px] font-bold text-background">{initials(organisation.name)}</Text>
      </View>
      <Text className="shrink text-sm font-semibold text-foreground" numberOfLines={1}>
        {organisation.name}
      </Text>
      <Icon name="chevronDown" size={11} tone="muted" weight="bold" />
    </PressableFeedback>
  );
}

/** The account in use, as its initials, which opens the account sheet. */
function AccountButton() {
  const account = useTranslations('account');
  const router = useRouter();
  const { user } = useCurrentSession();

  if (!user) {
    return null;
  }

  return (
    <PressableFeedback
      accessibilityLabel={account('open')}
      accessibilityRole="button"
      animation={{ scale: { value: 0.94 } }}
      hitSlop={8}
      onPress={() => {
        router.push('/account');
      }}
    >
      <InitialsAvatar name={user.name} size="sm" />
    </PressableFeedback>
  );
}

type HeaderActionProps = {
  label: string;
  icon: IconName;
  onPress: () => void;
  /** Its words beside its icon, where the icon alone wouldn't say it, as the door's does. */
  isLabelShown?: boolean;
};

/**
 * A tab's one action beside its title (decision 1015), 36 points high so it sits on the title's
 * line without crowding it: a round "+" in the accent where adding is the action, as iOS's own
 * lists add one, named for VoiceOver and TalkBack; or a soft pill with its words where it opens a
 * place, as the door.
 */
export function HeaderAction({ label, icon, onPress, isLabelShown = false }: HeaderActionProps) {
  return (
    <PressableFeedback
      accessibilityLabel={label}
      accessibilityRole="button"
      animation={{ scale: { value: 0.94 } }}
      className={cn(
        'h-9 flex-row items-center justify-center gap-1.5 rounded-full',
        isLabelShown ? 'bg-default pl-3 pr-3.5' : 'w-9 bg-accent',
      )}
      hitSlop={6}
      onPress={onPress}
    >
      <Icon
        name={icon}
        size={isLabelShown ? 15 : 17}
        tone={isLabelShown ? 'accent' : 'accent-foreground'}
        weight="semibold"
      />
      {isLabelShown && <Text className="text-sm font-semibold text-foreground">{label}</Text>}
    </PressableFeedback>
  );
}
