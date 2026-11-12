'use client';

import { Paragraph } from '@heroui/react';
import { boxOfficeControllerReport } from '@mela/api-client';
import { boxOfficeReportSchema, type SellerTakings } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { useEffect, useState } from 'react';
import { useTranslations } from 'use-intl';

import { browserApi } from '../../lib/browser-api';

export type TakingsPanelProps = {
  organizationId: string;
  eventId: string;
  userId: string;
  /** Changes after each sale, so the figures follow. */
  refreshKey: string;
};

/** What this seller has taken at this event, by how it was paid: what they hand over at the end. */
export function TakingsPanel({ organizationId, eventId, userId, refreshKey }: TakingsPanelProps) {
  const t = useTranslations('sell.takings');
  const [mine, setMine] = useState<SellerTakings | null>(null);

  useEffect(() => {
    let isCurrent = true;

    void boxOfficeControllerReport({
      client: browserApi,
      path: { orgId: organizationId, eventId },
    }).then(({ data }) => {
      const report = boxOfficeReportSchema.safeParse(data);

      if (isCurrent && report.success) {
        setMine(report.data.sellers.find((seller) => seller.userId === userId) ?? null);
      }
    });

    return () => {
      isCurrent = false;
    };
  }, [organizationId, eventId, userId, refreshKey]);

  if (!mine) {
    return null;
  }

  return (
    <section aria-label={t('heading')} className="rounded-xl bg-surface p-3 text-sm">
      <Paragraph size="sm" className="font-medium">
        {t('summary', { tickets: mine.tickets, total: formatMoney(mine.total) })}
      </Paragraph>
      <Paragraph size="sm" className="text-muted tabular-nums">
        {t('byPayment', {
          cash: formatMoney(mine.cash),
          qr: formatMoney(mine.qr),
          card: formatMoney(mine.card),
        })}
      </Paragraph>
    </section>
  );
}
