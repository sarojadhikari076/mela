import { Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { Icon } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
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
 * What a locked app shows, over the screen it was on (decision 990): calm and plain, the lock and
 * the app's name in the middle, and the one button that unlocks under the thumb. Signing out is
 * always there, quietly under it, so a phone whose screen lock was removed, or whose owner can't
 * unlock it, isn't stuck. It signs out every account on the phone: whoever can't unlock it
 * shouldn't keep any of them (991).
 */
export function LockScreen({ methodName, onUnlock, onSignOut }: LockScreenProps) {
  const t = useTranslations('lock');
  const account = useTranslations('account');
  const canUnlock = methodName !== null;

  function lead() {
    if (methodName === null) {
      return t('noScreenLock');
    }

    return methodName ? t('lockedLead', { method: methodName }) : t('lockedLeadPlain');
  }

  return (
    <Screen>
      <View className="flex-1 px-5 pb-4">
        <View className="flex-1 items-center justify-center gap-5">
          <IconTile name={canUnlock ? 'faceId' : 'lock'} size="lg" />
          <View className="items-center gap-2">
            <Text
              accessibilityRole="header"
              className="text-center text-[28px] font-bold leading-[34px] text-foreground"
            >
              {t('locked')}
            </Text>
            <Text className="text-center text-base text-muted">{lead()}</Text>
          </View>
        </View>
        <View className="gap-2">
          {canUnlock && (
            <Button onPress={onUnlock} size="lg">
              <Icon name="faceId" size={18} tone="accent-foreground" />
              <Button.Label>{t('unlock')}</Button.Label>
            </Button>
          )}
          <Button onPress={onSignOut} size="lg" variant="ghost">
            {account('signOut')}
          </Button>
        </View>
      </View>
    </Screen>
  );
}
