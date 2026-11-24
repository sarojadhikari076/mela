import { BarButton } from '@mela/native/ui/bar-button';
import { Stack, useRouter } from 'expo-router';
import { Platform } from 'react-native';
import { useTranslations } from 'use-intl';

/**
 * Cancel in a page sheet's bar: iOS's word, as it draws its own sheets (decision 996), or on
 * Android the close mark Material puts at the start of a full-screen dialog (decision 1081).
 */
export function SheetCancel() {
  const t = useTranslations('slot');
  const router = useRouter();
  const close = () => {
    router.back();
  };

  if (Platform.OS === 'android') {
    return (
      <Stack.Screen
        options={{
          headerLeft: () => <BarButton icon="close" label={t('cancel')} onPress={close} />,
        }}
      />
    );
  }

  return (
    <Stack.Toolbar placement="left">
      <Stack.Toolbar.Button onPress={close}>{t('cancel')}</Stack.Toolbar.Button>
    </Stack.Toolbar>
  );
}
