import { needsPlatformTwoFactor, type CurrencyCode } from '@mela/contracts';
import { Notice } from '@mela/native/ui/notice';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';

import { ConsoleHome } from '../features/console/console-home';
import { overviewQuery } from '../features/console/console-queries';
import { useCurrentSession } from '../shared/session';

/**
 * Mela's console (decision 1029): for Mela's own staff only, as on the web, and only once their
 * account has a second step, which the API also insists on (decision 907). Without one, it says so
 * and opens Security's two-step set-up.
 */
export default function ConsoleRoute() {
  const router = useRouter();
  const { user } = useCurrentSession();
  const [currency, setCurrency] = useState<CurrencyCode | null>(null);
  const isStaff = user?.platformRole != null;
  const needsTwoStep = user !== null && needsPlatformTwoFactor(user);
  const overview = useQuery({ ...overviewQuery(currency), enabled: isStaff && !needsTwoStep });

  if (user === null || !isStaff) {
    return null;
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Mela console' }} />
      {needsTwoStep ? (
        <SettingsPage>
          <Notice
            action={{
              label: 'Set up two-step verification',
              onPress: () => {
                router.push('/two-step');
              },
            }}
            description="The console opens once your account asks for a second step at sign-in, as it does on the web."
            icon="shield"
            title="Turn on two-step verification"
            tone="warning"
          />
        </SettingsPage>
      ) : (
        <ConsoleHome
          failed={overview.isError}
          onCurrency={setCurrency}
          onOpen={(href) => {
            router.push(href);
          }}
          onRetry={() => {
            void overview.refetch();
          }}
          overview={overview.data}
        />
      )}
    </>
  );
}
