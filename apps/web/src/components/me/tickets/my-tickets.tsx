'use client';

import { Ticket } from '@gravity-ui/icons';
import { accountControllerOrders } from '@mela/api-client';
import { accountOrdersSchema } from '@mela/contracts';
import { EmptyState } from '@mela/ui';
import { useTranslations } from 'next-intl';

import { browserApi } from '../../../lib/browser-api';
import { Orders } from '../../found-orders';
import { ButtonLink, TextLink } from '../ui/links';
import { PageHeader } from '../ui/page-header';
import { ReadStates } from '../ui/read-states';
import { useRead } from '../use-read';

/**
 * Every order on the account's proved emails and mobiles (decision 1033), newest first, each
 * opening its tickets. Bought with another address, it's added on Account.
 */
export function MyTickets() {
  const t = useTranslations('me.tickets');
  const read = useRead(
    'orders',
    () => accountControllerOrders({ client: browserApi }),
    (data) => accountOrdersSchema.parse(data).orders,
  );

  return (
    <>
      <PageHeader
        actions={
          <ButtonLink href="/find-tickets" variant="secondary">
            {t('find')}
          </ButtonLink>
        }
        description={t('lead')}
        title={t('title')}
      />
      <ReadStates read={read}>
        {(orders) =>
          orders.length > 0 ? (
            <Orders orders={orders} />
          ) : (
            <EmptyState
              action={<TextLink href="/events">{t('browse')}</TextLink>}
              icon={Ticket}
              size="lg"
              title={t('none')}
            >
              {t('noneHint')}
            </EmptyState>
          )
        }
      </ReadStates>
    </>
  );
}
