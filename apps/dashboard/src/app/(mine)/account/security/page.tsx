import { getApiClient, getSignInMethods } from '@mela/api-client';
import {
  needsTwoFactor,
  phoneOfStandIn,
  TWO_FACTOR_ROLES,
  type SignedInDevice,
} from '@mela/contracts';
import { formatDateIn } from '@mela/i18n';
import { Problem } from '@mela/ui';
import type { Metadata } from 'next';
import { getLocale, getTimeZone, getTranslations } from 'next-intl/server';

import { ConnectedAccountsPanel } from '../../../../components/security/connected-accounts-panel';
import { PasswordPanel } from '../../../../components/security/password-panel';
import {
  SignedInDevicesPanel,
  type DeviceRow,
} from '../../../../components/security/signed-in-devices-panel';
import { TwoFactorPanel } from '../../../../components/security/two-factor-panel';
import { providerErrorMessage } from '../../../../lib/labels/auth-messages';
import { getSignedInDevices } from '../../../../lib/server/account';
import { getCurrentUser, getMemberships } from '../../../../lib/server/session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('security');

  return { title: `${t('metaTitle')} · Mela` };
}

export type SecurityPageProps = {
  searchParams: Promise<{ error?: string }>;
};

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Each device worded here, where the clock and the language are known, so the list renders the
 * same on the server and in the browser. "Active" is a day at a time, because Better Auth renews
 * a session at most once a day, and claiming minutes would be claiming what isn't stored.
 */
async function deviceRows(devices: readonly SignedInDevice[]): Promise<DeviceRow[]> {
  const [t, language, timeZone] = await Promise.all([
    getTranslations('security.devices'),
    getLocale(),
    getTimeZone(),
  ]);
  const now = Date.now();

  return [...devices]
    .sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent))
    .map(({ id, browser, os, kind, signedInAt, lastActiveAt, isCurrent }) => ({
      id,
      kind,
      isCurrent,
      name: browser && os ? t('on', { browser, os }) : (browser ?? os ?? t('unknown')),
      detail: t('detail', {
        days: Math.max(0, Math.floor((now - Date.parse(lastActiveAt)) / DAY_MS)),
        signedIn: formatDateIn(signedInAt, { language, timeZone }),
      }),
    }));
}

/** How the person signs in, and where they are signed in (decisions 598 and 843). */
export default async function SecurityPage({ searchParams }: SecurityPageProps) {
  const [user, memberships, methods, devices, { error }] = await Promise.all([
    getCurrentUser(),
    getMemberships(),
    getSignInMethods(getApiClient()),
    getSignedInDevices(),
    searchParams,
  ]);

  // The layout has already sent anyone signed out to sign in, with the way back here.
  if (!user) {
    return null;
  }

  const blocked = memberships.filter(({ role }) => needsTwoFactor(user, role));
  const isRequired =
    user.twoFactor.enforced &&
    user.hasPassword &&
    memberships.some(({ role }) => TWO_FACTOR_ROLES.some((needed) => needed === role));
  // An account made by a texted code signs in by it, with a stand-in address (decision 1123).
  const mobile = phoneOfStandIn(user.email);
  const t = await getTranslations('security');
  const providerError = providerErrorMessage(error, await getTranslations('auth.provider'));

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      {blocked.length > 0 && (
        <Problem
          message={t('blocked', { organisations: blocked.map(({ name }) => name).join(t('and')) })}
        />
      )}
      {providerError && <Problem message={providerError} />}

      <PasswordPanel email={user.email} hasPassword={user.hasPassword} mobile={mobile} />
      <TwoFactorPanel
        byMobile={mobile !== null}
        hasPassword={user.hasPassword}
        isEnabled={user.twoFactor.enabled}
        isRequired={isRequired}
      />
      {/* Google and Apple link only to a matching address (decision 248), which a mobile's lacks. */}
      {mobile === null && <ConnectedAccountsPanel methods={methods} />}
      <SignedInDevicesPanel devices={await deviceRows(devices)} />
    </div>
  );
}
