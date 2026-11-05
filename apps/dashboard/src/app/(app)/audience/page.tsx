import { Persons } from '@gravity-ui/icons';
import { listAudienceQuerySchema } from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';
import type { Metadata } from 'next';

import { AudienceTable } from '../../../components/orders/audience-table';
import { readListParams, type ListQuery } from '../../../lib/list-params';
import { getActiveMembership, getAudience } from '../../../lib/server/session';
import { ListPage } from '../../../shared/data/list-page';
import { ListScope } from '../../../shared/data/list-scope';
import { ListToolbar } from '../../../shared/data/list-toolbar';
import { EmptySection, ForbiddenSection } from '../../../shared/shell/empty-section';
import { PageHeader } from '../../../shared/shell/page-header';

export const metadata: Metadata = { title: 'Audience · TicketPulse' };

const TITLE = 'Audience';
const DESCRIPTION = 'Everyone who has bought from you, across all your events.';

export type AudiencePageProps = {
  searchParams: Promise<ListQuery>;
};

export default async function AudiencePage({ searchParams }: AudiencePageProps) {
  const organization = await getActiveMembership();
  const query = readListParams(listAudienceQuerySchema, await searchParams);
  const audience = organization && (await getAudience(organization.id, query));

  if (!audience) {
    return (
      <ForbiddenSection
        description={DESCRIPTION}
        emptyTitle="Your role can't see your audience"
        title={TITLE}
      />
    );
  }

  if (audience.total === 0 && !query.q) {
    return (
      <EmptySection
        description={DESCRIPTION}
        emptyHint="People who buy tickets will appear here."
        emptyTitle="No buyers yet"
        icon={Persons}
        title={TITLE}
      />
    );
  }

  return (
    <ListPage>
      <PageHeader title={TITLE} description={DESCRIPTION} />
      <ListScope>
        <ListToolbar searchLabel="Search names and emails" />
        <AudienceTable
          page={{
            ...audience,
            items: audience.items.map((buyer) => ({
              ...buyer,
              when: formatDateTime(buyer.lastOrderAt, { timeZone: 'Europe/London' }),
            })),
          }}
        />
      </ListScope>
    </ListPage>
  );
}
