import type { Metadata } from 'next';

import { CityEditor } from '../../../../components/platform/discovery/city-editor';
import { FeaturedShelf } from '../../../../components/platform/discovery/featured-shelf';
import { MergeDuplicates } from '../../../../components/platform/discovery/merge-duplicates';
import { getPlatformDiscovery } from '../../../../lib/server/platform';
import { getCurrentUser } from '../../../../lib/server/session';
import { Panel } from '../../../../shared/panel';
import { PageHeader } from '../../../../shared/shell/page-header';

export const metadata: Metadata = { title: 'Discovery · Platform · Mela' };

/**
 * What buyers browse, as Mela's staff shape it (decision 533): the home page's Featured shelf,
 * merging duplicate artists and venues organisers made, and the cities. Support can look; only
 * admins change anything, and every change is in the platform log. English only, like the rest of
 * the console.
 */
export default async function PlatformDiscoveryPage() {
  const [discovery, user] = await Promise.all([getPlatformDiscovery(), getCurrentUser()]);
  const canEdit = user?.platformRole === 'ADMIN';

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        description="What buyers see first, and the shared artists, venues and cities they browse by."
        title="Discovery"
      />
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel
          description="The home page's first shelf, in this order. Only listed events still to come can be on it."
          title="Featured"
        >
          <FeaturedShelf
            canEdit={canEdit}
            featured={discovery.featured}
            listed={discovery.listed}
          />
        </Panel>
        <div className="flex min-w-0 flex-col gap-6">
          <Panel
            description="Organisers add artists as they type, so the same one can appear twice. Merging moves every date to the one you keep, and the old page forwards there."
            title="Merge duplicate artists"
          >
            <MergeDuplicates canEdit={canEdit} kind="artist" />
          </Panel>
          <Panel
            description="The same for venues: every event at the duplicate moves to the one you keep."
            title="Merge duplicate venues"
          >
            <MergeDuplicates canEdit={canEdit} kind="venue" />
          </Panel>
          <Panel
            description={`${String(discovery.cities.length)} cities. Buyers browse by these, and organisers place their events in them.`}
            title="Cities"
          >
            <CityEditor canEdit={canEdit} cities={discovery.cities} />
          </Panel>
        </div>
      </div>
    </div>
  );
}
