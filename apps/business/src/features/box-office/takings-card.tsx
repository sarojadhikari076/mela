import type { BoxOfficeReport } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { useTranslations } from 'use-intl';

export type TakingsCardProps = {
  /** Undefined until the API has answered. */
  report: BoxOfficeReport | undefined;
  userId: string;
};

/**
 * What this seller has taken at this event, by how it was paid: what they hand over at the end.
 * A section of its own under the sale, its one row led by the money's mark.
 */
export function TakingsCard({ report, userId }: TakingsCardProps) {
  const t = useTranslations('boxOffice.takings');
  const mine = report?.sellers.find((seller) => seller.userId === userId);

  if (!mine) {
    return null;
  }

  return (
    <Section title={t('heading')}>
      <ListCard inset="leading" look="inset">
        <ListRow
          leading={<IconTile name="money" />}
          subtitle={t('byPayment', {
            cash: formatMoney(mine.cash),
            qr: formatMoney(mine.qr),
            card: formatMoney(mine.card),
          })}
          subtitleLines={2}
          title={t('summary', { tickets: mine.tickets, total: formatMoney(mine.total) })}
          titleLines={2}
        />
      </ListCard>
    </Section>
  );
}
