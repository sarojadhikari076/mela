import { needsTwoFactor } from '@mela/contracts';
import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { connectedQuery, devicesQuery } from '../features/security/security-queries';
import { SecurityScreen, type TwoStepState } from '../features/security/security-screen';
import { useSecurityActions } from '../features/security/use-security-actions';
import { useActiveOrganisation } from '../shared/organisations';
import { useCurrentSession } from '../shared/session';

/** Settings › Security (decision 1017): what the screen shows, and where each row goes. */
export default function SecurityRoute() {
  const words = useTranslations('securityApp');
  const router = useRouter();
  const { user } = useCurrentSession();
  const { organisation } = useActiveOrganisation();
  const devices = useQuery(devicesQuery);
  const connected = useQuery(connectedQuery);
  const actions = useSecurityActions({ devices: devices.data });

  if (user === null) {
    return null;
  }

  const twoStep: TwoStepState = user.twoFactor.enabled
    ? 'on'
    : user.memberships.some(({ role }) => needsTwoFactor(user, role))
      ? 'needed'
      : 'off';

  return (
    <>
      <Stack.Screen options={{ title: words('title') }} />
      <SecurityScreen
        connected={connected.data}
        devices={devices.data}
        onDisconnect={actions.disconnect}
        onOpenTwoStep={() => {
          router.push('/two-step');
        }}
        onSignOutDevice={actions.signOutDevice}
        onSignOutOthers={actions.signOutOthers}
        timeZone={organisation?.timeZone ?? 'Asia/Kathmandu'}
        twoStep={twoStep}
      />
    </>
  );
}
