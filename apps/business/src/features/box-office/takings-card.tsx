import type { BoxOfficeReport } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Card } from 'heroui-native';
import { useTranslations } from 'use-intl';

export type TakingsCardProps = {
  /** Undefined until the API has answered. */
  report: BoxOfficeReport | undefined;
  userId: string;
};

/** What this seller has taken at this event, by how it was paid: what they hand over at the end. */
export function TakingsCard({ report, userId }: TakingsCardProps) {
  const t = useTranslations('boxOffice.takings');
  const mine = report?.sellers.find((seller) => seller.userId === userId);

  if (!mine) {
    return null;
  }

  return (
    <Card>
      <Card.Body className="gap-1">
        <Card.Title>{t('heading')}</Card.Title>
        <Card.Description>
          {t('summary', { tickets: mine.tickets, total: formatMoney(mine.total) })}
        </Card.Description>
        <Text className="text-sm text-muted tabular-nums">
          {t('byPayment', {
            cash: formatMoney(mine.cash),
            qr: formatMoney(mine.qr),
            card: formatMoney(mine.card),
          })}
        </Text>
      </Card.Body>
    </Card>
  );
}
