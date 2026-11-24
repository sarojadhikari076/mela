import type { BoxOfficeReport } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { IconTile } from '@mela/native/ui/icon-tile';
import { InitialsAvatar } from '@mela/native/ui/initials-avatar';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { HeaderActions } from '../../shared/header-actions';
import { EmptyLine, Section } from '../../shared/row-list';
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

type HoldingsProps = Pick<AllocationsScreenProps, 'onSeller'> & {
  holdings: readonly SellerHolding[];
};

/**
 * Tickets set aside for each seller, which they sell in the box office: each seller by their
 * initials, with what they hold of each ticket under their name, opening to change it.
 */
function Holdings({ holdings, onSeller }: HoldingsProps) {
  const t = useTranslations('allocations');

  return (
    <Section description={t('description')} title={t('title')}>
      {holdings.length === 0 ? (
        <EmptyLine hint={t('emptyHint')} icon="boxOffice" title={t('emptyTitle')} />
      ) : (
        <ListCard inset="leading">
          {holdings.map((seller) => (
            <ListRow
              accessibilityLabel={t('change', { name: seller.name })}
              key={seller.userId}
              leading={<InitialsAvatar name={seller.name} size="sm" />}
              onPress={() => {
                onSeller(seller);
              }}
              subtitle={seller.items
                .map(({ ticketName, quantity, sold, left }) =>
                  t('counts', { ticket: ticketName, sold, quantity, left }),
                )
                .join(' · ')}
              title={seller.name}
            />
          ))}
        </ListCard>
      )}
    </Section>
  );
}

type TakingsProps = { report: BoxOfficeReport };

/**
 * What each seller took, by how it was paid: what they hand over at the end of the night, all of
 * it together, and Mela's fee on it, which the organiser owes until a payout settles it (456).
 */
function Takings({ report }: TakingsProps) {
  const t = useTranslations('allocations.takings');

  return (
    <Section description={t('description')} title={t('title')}>
      {report.sellers.length === 0 ? (
        <EmptyLine hint={t('emptyHint')} icon="cash" title={t('emptyTitle')} />
      ) : (
        <View className="gap-3">
          <ListCard inset="leading">
            {report.sellers.map((seller) => (
              <ListRow
                key={seller.userId}
                leading={
                  seller.name ? (
                    <InitialsAvatar name={seller.name} size="sm" />
                  ) : (
                    <IconTile name="person" />
                  )
                }
                subtitle={t('line', {
                  tickets: seller.tickets,
                  cash: formatMoney(seller.cash),
                  qr: formatMoney(seller.qr),
                  card: formatMoney(seller.card),
                })}
                title={seller.name || t('formerMember')}
                value={formatMoney(seller.total)}
              />
            ))}
          </ListCard>
          <ListCard inset="leading">
            <ListRow
              leading={<IconTile name="cash" />}
              title={t('totalRow')}
              value={formatMoney(report.total)}
            />
            <ListRow
              leading={<IconTile name="percent" />}
              title={t('feeOwed')}
              value={formatMoney(report.feeOwed)}
            />
          </ListCard>
        </View>
      )}
    </Section>
  );
}

/**
 * An event's box office from the office (doc 23's M5), the dashboard's on a phone: the tickets set
 * aside for each seller, changed in a sheet (its "+" is in the page's bar, decision 1080), and what
 * every seller has taken.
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
      {canAllocate && (
        <HeaderActions primary={{ label: t('add'), icon: 'add', onPress: props.onAdd }} />
      )}
      {canAllocate && holdings && <Holdings {...props} holdings={holdings} />}
      {report && <Takings report={report} />}
    </RunningPage>
  );
}
