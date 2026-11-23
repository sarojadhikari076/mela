import { activeMembership, type CurrentUser } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { EmptyState } from '@mela/native/ui/empty-state';
import { InitialsAvatar } from '@mela/native/ui/initials-avatar';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { TabScroll } from '@mela/native/ui/tab-scroll';
import { Chip, PressableFeedback } from 'heroui-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { OrganisationMark } from '../../shared/organisation-mark';

export type HomeScreenProps = {
  user: CurrentUser;
  onSwitch: (organizationId: string) => void;
  /** The account menu: the accounts on this phone, settings and signing out (decision 991). */
  onOpenAccount: () => void;
  /** A switch is on its way to the API, so another can't start until it lands. */
  isSwitching?: boolean;
  /** Something to say once, under the heading, such as the app lock's offer. */
  notice?: ReactNode;
  /** To set up an organisation, for someone on no team yet, as after signing up (decision 1022). */
  onCreateOrganisation: () => void;
};

type HeaderProps = { name: string; onOpenAccount: () => void };

/**
 * The top of the page as every tab's is (decision 1015): who is signed in in a small muted line,
 * the tab's name at iOS's large-title size, and the account's initials at its end, which open the
 * account sheet, as the App Store sets its own beside its title.
 */
function Header({ name, onOpenAccount }: HeaderProps) {
  const t = useTranslations();

  return (
    <View className="flex-row items-end justify-between gap-3">
      <View className="shrink gap-1">
        <Text className="text-sm font-medium text-muted">{t('home.signedInAs', { name })}</Text>
        <Text
          accessibilityRole="header"
          className="text-[28px] font-bold leading-[34px] text-foreground"
        >
          {t('tabs.home')}
        </Text>
      </View>
      <PressableFeedback
        accessibilityLabel={t('account.open')}
        accessibilityRole="button"
        animation={{ scale: { value: 0.94 } }}
        className="pb-1"
        hitSlop={8}
        onPress={onOpenAccount}
      >
        <InitialsAvatar name={name} size="sm" />
      </PressableFeedback>
    </View>
  );
}

/**
 * Who is signed in and the organisations they work for, for an organisation without a home of
 * its own yet (doc 12's M5). The one they work in is marked, by the dashboard's rule; any other
 * is a row to switch to, as on the organisations sheet, which tells a screen reader where to.
 */
export function HomeScreen({
  user,
  onSwitch,
  onOpenAccount,
  isSwitching = false,
  notice,
  onCreateOrganisation,
}: HomeScreenProps) {
  const t = useTranslations('home');
  const words = useTranslations('homeApp');
  const activeId = activeMembership(user)?.id;

  return (
    <TabScroll>
      <Header name={user.name} onOpenAccount={onOpenAccount} />

      {notice}

      <Section title={t('organisations')}>
        {user.memberships.length === 0 ? (
          <EmptyState
            action={{ label: words('createFirst'), onPress: onCreateOrganisation, icon: 'add' }}
            description={words('createFirstBody')}
            icon="team"
            title={t('noOrganisations')}
          />
        ) : (
          <ListCard inset="leading">
            {user.memberships.map(({ id, name }) => {
              const isActive = id === activeId;

              return (
                <ListRow
                  accessibilityLabel={isActive ? undefined : t('switchTo', { name })}
                  isDisabled={!isActive && isSwitching}
                  isSelected={isActive}
                  key={id}
                  leading={<OrganisationMark isActive={isActive} name={name} />}
                  onPress={
                    isActive
                      ? undefined
                      : () => {
                          onSwitch(id);
                        }
                  }
                  title={name}
                  trailing={
                    isActive ? (
                      <Chip color="accent" size="sm" variant="soft">
                        {t('active')}
                      </Chip>
                    ) : undefined
                  }
                />
              );
            })}
          </ListCard>
        )}
      </Section>
    </TabScroll>
  );
}
