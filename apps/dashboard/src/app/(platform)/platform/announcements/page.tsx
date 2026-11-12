import type { Metadata } from 'next';

import { AnnouncementsBoard } from '../../../../components/platform/announcements-board';
import {
  getPlatformAnnouncements,
  getPlatformOrganizations,
} from '../../../../lib/server/platform';
import { getCurrentUser } from '../../../../lib/server/session';
import { Panel } from '../../../../shared/panel';
import { PageHeader } from '../../../../shared/shell/page-header';

export const metadata: Metadata = { title: 'Notices · Platform · Mela' };

/** The organisations a notice can be sent to by name, which covers every one Mela has today. */
const PICKABLE_ORGANIZATIONS = 100;

/** Notices from Mela on organisers' dashboards (decision 500). */
export default async function PlatformAnnouncementsPage() {
  const [announcements, organizations, user] = await Promise.all([
    getPlatformAnnouncements(),
    getPlatformOrganizations({ page: 1, pageSize: PICKABLE_ORGANIZATIONS }),
    getCurrentUser(),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        description="A banner on organisers' dashboards, in English and Nepali, between two times. Each person can put it away."
        title="Notices"
      />
      <Panel title="Notices">
        <AnnouncementsBoard
          announcements={announcements.items}
          isAdmin={user?.platformRole === 'ADMIN'}
          organizations={organizations.items.map(({ id, name, slug }) => ({
            value: id,
            label: name,
            detail: slug,
          }))}
        />
      </Panel>
    </div>
  );
}
