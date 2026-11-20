import type { CurrentUser } from '@mela/contracts';
import { Button, Card, Chip } from 'heroui-native';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';

export type HomeScreenProps = {
  user: CurrentUser;
  onSwitch: (organizationId: string) => void;
  onSignOut: () => void;
};

/**
 * Who is signed in and the organisations they work for, until M2 brings the palace's day. The
 * active one is marked; any other can be switched to, as from the dashboard's account menu.
 */
export function HomeScreen({ user, onSwitch, onSignOut }: HomeScreenProps) {
  const t = useTranslations('home');

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView contentContainerClassName="gap-6 p-6">
        <Text accessibilityRole="header" className="text-2xl font-bold text-foreground">
          {t('signedInAs', { name: user.name })}
        </Text>

        <View className="gap-3">
          <Text className="text-base font-semibold text-foreground">{t('organisations')}</Text>
          {user.memberships.length === 0 && (
            <Text className="text-muted">{t('noOrganisations')}</Text>
          )}
          {user.memberships.map(({ id, name }) => {
            const isActive = id === user.activeOrganizationId;

            return (
              <Card key={id}>
                <Card.Body className="flex-row items-center justify-between gap-3">
                  <Card.Title className="flex-1">{name}</Card.Title>
                  {isActive ? (
                    <Chip>{t('active')}</Chip>
                  ) : (
                    <Button
                      accessibilityLabel={t('switchTo', { name })}
                      onPress={() => {
                        onSwitch(id);
                      }}
                      size="sm"
                      variant="secondary"
                    >
                      {t('switchTo', { name })}
                    </Button>
                  )}
                </Card.Body>
              </Card>
            );
          })}
        </View>

        <Button onPress={onSignOut} variant="tertiary">
          {t('signOut')}
        </Button>
      </ScrollView>
    </SafeAreaView>
  );
}
