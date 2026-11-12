import type { Metadata } from 'next';

import { SettingsBoard } from '../../../../components/platform/settings-board';
import { getPlatformSettings } from '../../../../lib/server/platform';
import { getCurrentUser } from '../../../../lib/server/session';
import { PageHeader } from '../../../../shared/shell/page-header';

export const metadata: Metadata = { title: 'Settings · Platform · Mela' };

/** Mela's own settings, which every organisation's prices, limits and switches follow (490, 500). */
export default async function PlatformSettingsPage() {
  const [settings, user] = await Promise.all([getPlatformSettings(), getCurrentUser()]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        description="What every organisation follows unless its own terms say otherwise. Each change is logged with its reason, and reaches new checkouts at once."
        title="Settings"
      />
      <SettingsBoard isAdmin={user?.platformRole === 'ADMIN'} settings={settings.items} />
    </div>
  );
}
