import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { NotificationSettings } from '../../../../components/account/notification-settings';
import { notificationGroupsFor } from '../../../../lib/notification-groups';
import { getPreferences } from '../../../../lib/server/account';
import { getCurrentUser } from '../../../../lib/server/session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('accountPage.pages');

  return { title: `${t('notifications')} · Mela` };
}

/**
 * The emails about the team's work this person gets (decision 846). One choice for all their
 * organisations, so the rows are those any role of theirs is sent.
 */
export default async function NotificationsPage() {
  const [user, preferences] = await Promise.all([getCurrentUser(), getPreferences()]);

  // The layout has already sent anyone signed out to sign in.
  if (!user) {
    return null;
  }

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <NotificationSettings
        email={user.email}
        emails={preferences.emails}
        groups={notificationGroupsFor(user.memberships.map(({ role }) => role))}
      />
    </div>
  );
}
