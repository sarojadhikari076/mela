import { CardContent, CardRoot, Paragraph } from '@heroui/react';
import { formatMoney } from '@ticketpulse/i18n';
import type { Metadata } from 'next';

import { EmptySection } from '../../../components/shell/empty-section';
import { PageHeader } from '../../../components/shell/page-header';
import { getActiveMembership, getOrganizationSales } from '../../../lib/session';

export const metadata: Metadata = { title: 'Finance · TicketPulse' };

const TITLE = 'Finance';
const DESCRIPTION = 'Track sales, refunds and payouts.';

export default async function FinancePage() {
  const organization = await getActiveMembership();
  const sales = organization && (await getOrganizationSales(organization.id));

  if (!sales) {
    return (
      <EmptySection
        title={TITLE}
        description={DESCRIPTION}
        emptyTitle="Your role can't see sales"
        emptyHint="Ask your organisation's owner if you need access."
      />
    );
  }

  if (sales.orderCount === 0) {
    return (
      <EmptySection
        title={TITLE}
        description={DESCRIPTION}
        emptyTitle="No sales yet"
        emptyHint="Sales and payouts will appear here after your first order."
      />
    );
  }

  const figures = [
    { label: 'Buyers paid', value: formatMoney(sales.gross) },
    { label: 'You receive', value: formatMoney(sales.organiserReceives) },
    { label: 'Orders', value: sales.orderCount.toLocaleString('en-GB') },
    { label: 'Items sold', value: sales.itemCount.toLocaleString('en-GB') },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={TITLE} description={DESCRIPTION} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {figures.map(({ label, value }) => (
          <CardRoot key={label}>
            <CardContent className="flex flex-col gap-1">
              <span className="text-sm text-muted">{label}</span>
              <span className="text-2xl font-semibold">{value}</span>
            </CardContent>
          </CardRoot>
        ))}
      </div>
      <Paragraph size="sm">
        You receive this before Stripe’s processing fee. Stripe pays it out to your bank.
      </Paragraph>
    </div>
  );
}
