import { Stack, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

/** Cancel in a page sheet's bar, as iOS draws it on its own sheets (decision 996). */
export function SheetCancel() {
  const t = useTranslations('slot');
  const router = useRouter();

  return (
    <Stack.Toolbar placement="left">
      <Stack.Toolbar.Button
        onPress={() => {
          router.back();
        }}
      >
        {t('cancel')}
      </Stack.Toolbar.Button>
    </Stack.Toolbar>
  );
}
