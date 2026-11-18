import { Persons } from '@gravity-ui/icons';
import { listAudienceQuerySchema } from '@mela/contracts';
import { formatDateTimeIn } from '@mela/i18n';
import type { Metadata } from 'next';
import { getLocale, getTimeZone, getTranslations } from 'next-intl/server';

import { AudienceTable } from '../../../components/orders/audience-table';
import { readListParams, type ListQuery } from '../../../lib/list-params';
import { getActiveMembership, getAudience } from '../../../lib/server/session';
import { ListScope } from '../../../shared/data/list-scope';
import { ListToolbar } from '../../../shared/data/list-toolbar';
import { EmptySection, ForbiddenSection } from '../../../shared/shell/empty-section';
import { PageHeader } from '../../../shared/shell/page-header';
import { ListTemplate } from '../../../shared/templates/list-template';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('audience');

  return { title: `${t('title')} · Mela` };
}

export type AudiencePageProps = {
  searchParams: Promise<ListQuery>;
};

export default async function AudiencePage({ searchParams }: AudiencePageProps) {
  const [t, language] = await Promise.all([getTranslations('audience'), getLocale()]);
  const timeZone = await getTimeZone();
  const title = t('title');
  const description = t('description');
  const organization = await getActiveMembership();
  const query = readListParams(listAudienceQuerySchema, await searchParams);
  const audience = organization && (await getAudience(organization.id, query));

  if (!audience) {
    return <ForbiddenSection description={description} emptyTitle={t('forbidden')} title={title} />;
  }

  if (audience.total === 0 && !query.q) {
    return (
      <EmptySection
        description={description}
        emptyHint={t('emptyHint')}
        emptyTitle={t('emptyTitle')}
        icon={Persons}
        title={title}
      />
    );
  }

  return (
    <ListTemplate>
      <PageHeader title={title} description={description} />
      <ListScope>
        <ListToolbar searchLabel={t('search')} />
        <AudienceTable
          page={{
            ...audience,
            items: audience.items.map((buyer) => ({
              ...buyer,
              when: formatDateTimeIn(buyer.lastOrderAt, { language, timeZone }),
            })),
          }}
        />
      </ListScope>
    </ListTemplate>
  );
}
