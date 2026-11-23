import { startPagesFor } from '@mela/contracts';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { Preferences } from '../../../../components/account/preferences';
import { getPreferences } from '../../../../lib/server/account';
import { getCurrentUser } from '../../../../lib/server/session';
import { Panel } from '../../../../shared/panel';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('accountPage.pages');

  return { title: `${t('preferences')} · Mela` };
}

/** How the dashboard reads to this person, whichever organisation they're in (decision 845). */
export default async function PreferencesPage() {
  const [user, preferences, t] = await Promise.all([
    getCurrentUser(),
    getPreferences(),
    getTranslations('accountPage'),
  ]);

  // The layout has already sent anyone signed out to sign in.
  if (!user) {
    return null;
  }

  return (
    <Panel className="max-w-3xl" title={t('pages.preferences')}>
      <Preferences startPage={preferences.startPage} startPages={startPagesFor(user.memberships)} />
    </Panel>
  );
}
