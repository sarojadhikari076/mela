import type { CurrencyCode, LedgerBalance, LedgerSummary, SalesSummary } from '@mela/contracts';
import { formatCount, formatDateIn, formatMoney, LANGUAGE_LOCALES } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { ErrorState } from '@mela/native/ui/empty-state';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { StatsSkeleton } from '@mela/native/ui/skeletons';
import { HeadlineFigure } from '@mela/native/ui/stat';
import { TabScroll } from '@mela/native/ui/tab-scroll';
import { useThemeColor } from 'heroui-native';
import type { ReactNode } from 'react';
import { RefreshControl, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { EmptyLine, RowList, Section } from '../../shared/row-list';

export type FinanceScreenProps = {
  header: ReactNode;
  /** Undefined until the API has answered. */
  sales: SalesSummary | undefined;
  /**
   * The chosen currency's position: undefined until read, or for a role that can't see payouts;
   * null when Mela holds nothing in it, as for card sales Stripe pays out itself.
   */
  balance: LedgerBalance | null | undefined;
  hold: LedgerSummary['hold'] | undefined;
  /** Payouts to the bank, for a rupee balance (decision 427); null otherwise. */
  bank: ReactNode;
  currencies: readonly CurrencyCode[];
  currency: CurrencyCode | null;
  onCurrency: (currency: CurrencyCode) => void;
  /** Nepal's entertainment tax, for a rupee organisation (decision 469). */
  showsTax: boolean;
  timeZone: string;
  failed: boolean;
  onRetry: () => void;
  isRefreshing: boolean;
  onRefresh: () => void;
  onStatement: () => void;
  onTax: () => void;
};

type FiguresProps = { sales: SalesSummary };

/**
 * What buyers paid, all time, as the page's headline figure, then what the organisation receives,
 * Mela's fees and the orders as a ledger of rows (decision 1015).
 */
function Figures({ sales }: FiguresProps) {
  const t = useTranslations('finance.figures');
  const locale = LANGUAGE_LOCALES[useLocale() === 'ne' ? 'ne' : 'en'];
  const fees = {
    ...sales.gross,
    amountMinor: sales.gross.amountMinor - sales.organiserReceives.amountMinor,
  };
  const paid = formatMoney(sales.gross);
  const rows = [
    {
      key: 'receive',
      label: t('youReceive'),
      value: formatMoney(sales.organiserReceives),
      detail: t('beforeProcessing'),
    },
    { key: 'fees', label: t('melaFees'), value: formatMoney(fees), detail: '' },
    {
      key: 'orders',
      label: t('orders'),
      value: formatCount(sales.orderCount, locale),
      detail: t('ticketsAndItems', { count: sales.itemCount }),
    },
  ] as const;

  return (
    <View className="gap-4">
      <HeadlineFigure
        accessibilityLabel={`${t('buyersPaid')}, ${paid}, ${t('allTime')}`}
        footnote={t('allTime')}
        label={t('buyersPaid')}
        value={paid}
      />
      <ListCard>
        {rows.map(({ key, label, value, detail }) => (
          <ListRow key={key} subtitle={detail} title={label} value={value} />
        ))}
      </ListCard>
    </View>
  );
}

type BalanceProps = Pick<FinanceScreenProps, 'hold' | 'timeZone'> & { balance: LedgerBalance };

/**
 * What Mela owes the organisation for money it collected, or is owed for door sales (decision
 * 463): what's available now as the section's figure, then what's still held for refunds, what
 * was collected, and the door fees not yet settled, as a ledger's rows.
 */
function Balance({ balance, hold, timeZone }: BalanceProps) {
  const t = useTranslations('finance.payouts');
  const language = useLocale();
  const isOwed = balance.available.amountMinor < 0;

  return (
    <View className="gap-3">
      <HeadlineFigure
        accessibilityLabel={`${t('available')}, ${formatMoney(balance.available)}`}
        footnote={isOwed ? t('availableOwed') : t('availableDetail')}
        footnoteTone={isOwed ? 'warning' : 'muted'}
        label={t('available')}
        value={formatMoney(balance.available)}
      />
      <ListCard>
        <ListRow
          subtitle={
            balance.nextReleaseAt
              ? t('heldUntil', {
                  date: formatDateIn(balance.nextReleaseAt, { timeZone, language }),
                })
              : t('heldNone')
          }
          title={t('held')}
          value={formatMoney(balance.held)}
        />
        <ListRow title={t('collected')} value={formatMoney(balance.collected)} />
        {balance.boxOfficeFeesOwed.amountMinor > 0 && (
          <ListRow title={t('doorFees')} value={formatMoney(balance.boxOfficeFeesOwed)} />
        )}
      </ListCard>
      {hold && (
        <Text className="text-sm text-muted">
          {hold.basis === 'EVENT_END'
            ? t('holdNote', { days: hold.days })
            : t('holdNotePayment', { days: hold.days })}
        </Text>
      )}
    </View>
  );
}

type PayoutsProps = Pick<FinanceScreenProps, 'hold' | 'timeZone' | 'bank' | 'showsTax'> &
  Pick<FinanceScreenProps, 'onStatement' | 'onTax'> & { balance: LedgerBalance };

/** The balance, the bank's payouts, and the statement and tax behind them. */
function Payouts(props: PayoutsProps) {
  const t = useTranslations('finance');

  return (
    <>
      <Section title={t('payouts.title')}>
        <Balance balance={props.balance} hold={props.hold} timeZone={props.timeZone} />
      </Section>
      {props.bank}
      <RowList
        rows={[
          {
            key: 'statement',
            icon: 'document',
            title: t('statement.title'),
            description: t('statement.hint'),
            onPress: props.onStatement,
          },
          ...(props.showsTax
            ? [
                {
                  key: 'tax',
                  icon: 'receipt' as const,
                  title: t('tax.title'),
                  description: t('tax.hint'),
                  onPress: props.onTax,
                },
              ]
            : []),
        ]}
      />
    </>
  );
}

/**
 * An organiser's money (doc 23's M5), the dashboard's Finance and Payouts on a phone: what buyers
 * paid and what the organisation receives, then for the roles that see payouts what Mela owes it,
 * the bank's payouts, the statement and Nepal's entertainment tax. One currency at a time,
 * because two are never added (decision 431).
 */
export function FinanceScreen(props: FinanceScreenProps) {
  const t = useTranslations('finance');
  const accent = useThemeColor('accent');
  const { sales, balance } = props;

  return (
    <TabScroll
      refreshControl={
        <RefreshControl
          colors={[accent]}
          onRefresh={props.onRefresh}
          refreshing={props.isRefreshing}
          tintColor={accent}
        />
      }
    >
      {props.header}
      <View className="gap-4">
        {props.currencies.length > 1 && props.currency && (
          <Choice
            label={t('currency')}
            onChange={props.onCurrency}
            options={props.currencies.map((code) => ({ value: code, label: code }))}
            value={props.currency}
          />
        )}
        {sales ? (
          <Figures sales={sales} />
        ) : props.failed ? (
          <ErrorState isInline onRetry={props.onRetry} retry={t('retry')} title={t('failed')} />
        ) : (
          <StatsSkeleton />
        )}
      </View>
      {balance && <Payouts {...props} balance={balance} />}
      {balance === null && (
        <Section title={t('payouts.title')}>
          <EmptyLine hint={t('payouts.emptyHint')} icon="payout" title={t('payouts.emptyTitle')} />
        </Section>
      )}
    </TabScroll>
  );
}
