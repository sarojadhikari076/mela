import { Heading, Paragraph } from '@heroui/react';
import { getApiClient, getSignInMethods } from '@mela/api-client';
import { needsTwoFactor, TWO_FACTOR_ROLES } from '@mela/contracts';
import { Problem } from '@mela/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { ConnectedAccountsPanel } from '../../../components/security/connected-accounts-panel';
import { PasswordPanel } from '../../../components/security/password-panel';
import { TwoFactorPanel } from '../../../components/security/two-factor-panel';
import { providerErrorMessage } from '../../../lib/labels/auth-messages';
import { getCurrentUser, getMemberships } from '../../../lib/server/session';
import { BackLink } from '../../../shared/action-link';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('security');

  return { title: `${t('metaTitle')} · Mela` };
}

export type SecurityPageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function SecurityPage({ searchParams }: SecurityPageProps) {
  const [user, memberships, methods, { error }] = await Promise.all([
    getCurrentUser(),
    getMemberships(),
    getSignInMethods(getApiClient()),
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
  const t = await getTranslations('security');
  const providerError = providerErrorMessage(error, await getTranslations('auth.provider'));

  return (
    <>
      <BackLink href="/account">{t('back')}</BackLink>
      <div className="flex flex-col gap-1">
        <Heading level={1} className="text-2xl">
          {t('heading')}
        </Heading>
        <Paragraph className="text-muted">{t('lead', { email: user.email })}</Paragraph>
      </div>

      {blocked.length > 0 && (
        <Problem
          message={t('blocked', { organisations: blocked.map(({ name }) => name).join(t('and')) })}
        />
      )}
      {providerError && <Problem message={providerError} />}

      <PasswordPanel email={user.email} hasPassword={user.hasPassword} />
      <TwoFactorPanel
        hasPassword={user.hasPassword}
        isEnabled={user.twoFactor.enabled}
        isRequired={isRequired}
      />
      <ConnectedAccountsPanel methods={methods} />
    </>
  );
}
