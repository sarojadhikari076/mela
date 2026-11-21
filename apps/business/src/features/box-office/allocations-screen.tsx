import type { BoxOfficeReport } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Button, Card, Separator } from 'heroui-native';
import { Fragment } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { EmptyLine, RowList, Section } from '../../shared/row-list';
import { RunningPage } from '../../shared/running-page';

import type { SellerHolding } from './holdings';

export type AllocationsScreenProps = {
  /** Undefined until the API has answered, and for a role that can't set tickets aside. */
  holdings: SellerHolding[] | undefined;
  canAllocate: boolean;
  /** Undefined until the API has answered. */
  report: BoxOfficeReport | undefined;
  failed: boolean;
  onRetry: () => void;
  isRefreshing: boolean;
  onRefresh: () => void;
  onAdd: () => void;
  onSeller: (seller: SellerHolding) => void;
};

type HoldingsProps = Pick<AllocationsScreenProps, 'onAdd' | 'onSeller'> & {
  holdings: readonly SellerHolding[];
};

/** Tickets set aside for each seller, which they sell in the box office, and what's left of each. */
function Holdings({ holdings, onAdd, onSeller }: HoldingsProps) {
  const t = useTranslations('allocations');

  return (
    <Section
      action={
        <Button onPress={onAdd} size="sm" variant="secondary">
          {t('add')}
        </Button>
      }
      description={t('description')}
      title={t('title')}
    >
      {holdings.length === 0 ? (
        <EmptyLine hint={t('emptyHint')} title={t('emptyTitle')} />
      ) : (
        <RowList
          rows={holdings.map((seller) => ({
            key: seller.userId,
            title: seller.name,
            description: seller.items
              .map(({ ticketName, quantity, sold, left }) =>
                t('counts', { ticket: ticketName, sold, quantity, left }),
              )
              .join('\n'),
            accessibilityLabel: t('change', { name: seller.name }),
            onPress: () => {
              onSeller(seller);
            },
          }))}
        />
      )}
    </Section>
  );
}

type TakingsProps = { report: BoxOfficeReport };

/**
 * What each seller took, by how it was paid: what they hand over at the end of the night, and
 * Mela's fee on it, which the organiser owes until a payout settles it (decision 456).
 */
function Takings({ report }: TakingsProps) {
  const t = useTranslations('allocations.takings');

  return (
    <Section description={t('description')} title={t('title')}>
      {report.sellers.length === 0 ? (
        <EmptyLine hint={t('emptyHint')} title={t('emptyTitle')} />
      ) : (
        <Card>
          <Card.Body className="gap-2">
            {report.sellers.map((seller, index) => (
              <Fragment key={seller.userId}>
                {index > 0 && <Separator />}
                <View accessible className="gap-0.5 py-1">
                  <View className="flex-row justify-between gap-3">
                    <Text className="flex-1 text-base text-foreground">
                      {seller.name || t('formerMember')}
                    </Text>
                    <Text className="text-base font-medium text-foreground tabular-nums">
                      {formatMoney(seller.total)}
                    </Text>
                  </View>
                  <Text className="text-sm text-muted tabular-nums">
                    {t('line', {
                      tickets: seller.tickets,
                      cash: formatMoney(seller.cash),
                      qr: formatMoney(seller.qr),
                      card: formatMoney(seller.card),
                    })}
                  </Text>
                </View>
              </Fragment>
            ))}
            <Separator />
            <View accessible className="flex-row justify-between gap-3">
              <Text className="text-base font-semibold text-foreground">{t('totalRow')}</Text>
              <Text className="text-base font-semibold text-foreground tabular-nums">
                {formatMoney(report.total)}
              </Text>
            </View>
            <View accessible className="flex-row justify-between gap-3">
              <Text className="flex-1 text-sm text-muted">{t('feeOwed')}</Text>
              <Text className="text-sm text-muted tabular-nums">{formatMoney(report.feeOwed)}</Text>
            </View>
          </Card.Body>
        </Card>
      )}
    </Section>
  );
}

/**
 * An event's box office from the office (doc 23's M5), the dashboard's on a phone: the tickets set
 * aside for each seller, changed in a sheet, and what every seller has taken.
 */
export function AllocationsScreen(props: AllocationsScreenProps) {
  const t = useTranslations('allocations');
  const { holdings, report, canAllocate } = props;

  return (
    <RunningPage
      failed={props.failed}
      isLoaded={report !== undefined && (!canAllocate || holdings !== undefined)}
      isRefreshing={props.isRefreshing}
      onRefresh={props.onRefresh}
      onRetry={props.onRetry}
      words={{ failed: t('failed'), retry: t('retry') }}
    >
      {canAllocate && holdings && <Holdings {...props} holdings={holdings} />}
      {report && <Takings report={report} />}
    </RunningPage>
  );
}
