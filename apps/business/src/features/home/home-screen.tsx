import { activeMembership, type CurrentUser } from '@mela/contracts';
import { Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { Button, Card, Chip } from 'heroui-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { InitialsAvatar } from '../../shared/initials-avatar';

export type HomeScreenProps = {
  user: CurrentUser;
  onSwitch: (organizationId: string) => void;
  /** The account menu: the accounts on this phone, settings and signing out (decision 991). */
  onOpenAccount: () => void;
  /** A switch is on its way to the API, so another can't start until it lands. */
  isSwitching?: boolean;
  /** Something to say once, under the heading, such as the app lock's offer. */
  notice?: ReactNode;
};

/**
 * Who is signed in and the organisations they work for, until M2 brings the palace's day. The one
 * they work in is marked, by the dashboard's rule; any other can be switched to, as from the
 * dashboard's account menu. Each button says "Switch" and tells a screen reader where to.
 */
export function HomeScreen({
  user,
  onSwitch,
  onOpenAccount,
  isSwitching = false,
  notice,
}: HomeScreenProps) {
  const t = useTranslations('home');
  const account = useTranslations('account');
  const activeId = activeMembership(user)?.id;

  return (
    <Screen>
      <ScrollView contentContainerClassName="gap-6 p-6">
        <View className="flex-row items-center justify-between gap-3">
          <Text accessibilityRole="header" className="flex-1 text-2xl font-bold text-foreground">
            {t('signedInAs', { name: user.name })}
          </Text>
          <Pressable
            accessibilityLabel={account('open')}
            accessibilityRole="button"
            hitSlop={8}
            onPress={onOpenAccount}
          >
            <InitialsAvatar name={user.name} />
          </Pressable>
        </View>

        {notice}

        <View className="gap-3">
          <Text className="text-base font-semibold text-foreground">{t('organisations')}</Text>
          {user.memberships.length === 0 && (
            <Text className="text-muted">{t('noOrganisations')}</Text>
          )}
          {user.memberships.map(({ id, name }) => (
            <Card key={id}>
              <Card.Body className="flex-row items-center justify-between gap-3">
                <Card.Title className="flex-1">{name}</Card.Title>
                {id === activeId ? (
                  <Chip>{t('active')}</Chip>
                ) : (
                  <Button
                    accessibilityLabel={t('switchTo', { name })}
                    isDisabled={isSwitching}
                    onPress={() => {
                      onSwitch(id);
                    }}
                    size="sm"
                    variant="secondary"
                  >
                    {t('switch')}
                  </Button>
                )}
              </Card.Body>
            </Card>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}
