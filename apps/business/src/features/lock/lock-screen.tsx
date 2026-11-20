import { Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { Button } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

export type LockScreenProps = {
  /** How the phone unlocks, in words; null once the phone has no screen lock left. */
  methodName: string | null | undefined;
  onUnlock: () => void;
  onSignOut: () => void;
};

/**
 * What a locked app shows, over the screen it was on (decision 990). Signing out is always there,
 * so a phone whose screen lock was removed, or whose owner can't unlock it, isn't stuck. It signs
 * out every account on the phone: whoever can't unlock it shouldn't keep any of them (991).
 */
export function LockScreen({ methodName, onUnlock, onSignOut }: LockScreenProps) {
  const t = useTranslations('lock');
  const account = useTranslations('account');

  function lead() {
    if (methodName === null) {
      return t('noScreenLock');
    }

    return methodName ? t('lockedLead', { method: methodName }) : t('lockedLeadPlain');
  }

  return (
    <Screen>
      <View className="flex-1 justify-center gap-8 p-6">
        <View className="gap-2">
          <Text accessibilityRole="header" className="text-3xl font-bold text-foreground">
            {t('locked')}
          </Text>
          <Text className="text-base text-muted">{lead()}</Text>
        </View>
        <View className="gap-3">
          {methodName !== null && <Button onPress={onUnlock}>{t('unlock')}</Button>}
          <Button onPress={onSignOut} variant="tertiary">
            {account('signOut')}
          </Button>
        </View>
      </View>
    </Screen>
  );
}
