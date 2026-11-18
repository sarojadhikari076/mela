import { Chip, Paragraph } from '@heroui/react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { DeleteAccount } from '../../../components/account/delete-account';
import { Preferences } from '../../../components/account/preferences';
import { ProfileForm } from '../../../components/account/profile-form';
import { getCurrentUser } from '../../../lib/server/session';
import { ActionLink } from '../../../shared/action-link';
import { Fact } from '../../../shared/fact';
import { Panel } from '../../../shared/panel';
import { PageHeader } from '../../../shared/shell/page-header';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('accountPage');

  return { title: `${t('title')} · Mela` };
}

/**
 * The person's own account, apart from any organisation (decision 598): their name, how the
 * dashboard reads to them, and the organisations they belong to. How they sign in is Security.
 */
export default async function AccountPage() {
  const [user, t, roles] = await Promise.all([
    getCurrentUser(),
    getTranslations('accountPage'),
    getTranslations('roles'),
  ]);

  // The layout has already sent anyone signed out to sign in.
  if (!user) {
    return null;
  }

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader description={user.email} title={t('title')} />

      <Panel title={t('profile.title')}>
        <ProfileForm name={user.name} />
        <dl>
          <Fact label={t('profile.email')} layout="beside">
            {user.email}
          </Fact>
        </dl>
      </Panel>

      <Panel title={t('preferences.title')}>
        <Preferences />
      </Panel>

      <Panel
        action={<ActionLink href="/security">{t('security.open')}</ActionLink>}
        description={t('security.description')}
        title={t('security.title')}
      >
        <dl>
          <Fact label={t('security.twoFactor')} layout="beside">
            {user.twoFactor.enabled ? t('security.on') : t('security.off')}
          </Fact>
        </dl>
      </Panel>

      <Panel
        action={<ActionLink href="/organizations/new">{t('organisations.create')}</ActionLink>}
        title={t('organisations.title')}
      >
        {user.memberships.length === 0 ? (
          <Paragraph size="sm" className="text-muted">
            {t('organisations.none')}
          </Paragraph>
        ) : (
          <ul className="flex flex-col divide-y divide-separator">
            {user.memberships.map(({ id, name, role }) => (
              <li
                key={id}
                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <span className="min-w-0 truncate text-sm font-medium">{name}</span>
                <Chip size="sm">{roles(role)}</Chip>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <DeleteAccount email={user.email} />
    </div>
  );
}
