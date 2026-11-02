import { Persons } from '@gravity-ui/icons';
import { listAudienceQuerySchema } from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';
import type { Metadata } from 'next';

import { ListPage } from '../../../components/data/list-page';
import { ListScope } from '../../../components/data/list-scope';
import { ListToolbar } from '../../../components/data/list-toolbar';
import { AudienceTable } from '../../../components/orders/audience-table';
import { EmptySection, ForbiddenSection } from '../../../components/shell/empty-section';
import { PageHeader } from '../../../components/shell/page-header';
import { readListParams } from '../../../lib/list-params';
import { getActiveMembership, getAudience } from '../../../lib/session';

export const metadata: Metadata = { title: 'Audience · TicketPulse' };

const TITLE = 'Audience';
const DESCRIPTION = 'Everyone who has bought from you, across all your events.';

export default async function AudiencePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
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
