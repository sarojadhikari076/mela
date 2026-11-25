import { phoneOfStandIn } from '@mela/contracts';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { DeleteAccount } from '../../../components/account/delete-account';
import { ProfileForm } from '../../../components/account/profile-form';
import { getCurrentUser } from '../../../lib/server/session';
import { Fact } from '../../../shared/fact';
import { Panel } from '../../../shared/panel';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('accountPage');

  return { title: `${t('title')} · Mela` };
}

/**
 * The person's own account, apart from any organisation (decision 598): who they are to their
 * teams, and deleting the account. How the dashboard reads to them is Preferences, how they sign
 * in is Security, and where they belong is Organisations.
 */
export default async function AccountPage() {
  const [user, t] = await Promise.all([getCurrentUser(), getTranslations('accountPage')]);

  // The layout has already sent anyone signed out to sign in.
  if (!user) {
    return null;
  }

  // An account made by a texted code holds a stand-in address, never shown (decision 1123).
  const mobile = phoneOfStandIn(user.email);

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <Panel title={t('profile.title')}>
        <ProfileForm name={user.name} />
        <dl>
          <Fact label={mobile ? t('profile.mobile') : t('profile.email')} layout="beside">
            {mobile ?? user.email}
          </Fact>
        </dl>
      </Panel>

      <DeleteAccount email={user.email} />
    </div>
  );
}
