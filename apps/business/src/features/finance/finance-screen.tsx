import type { CurrencyCode, LedgerBalance, LedgerSummary, SalesSummary } from '@mela/contracts';
import { formatCount, formatDateIn, formatMoney, LANGUAGE_LOCALES } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { ErrorState } from '@mela/native/ui/empty-state';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { StatsSkeleton } from '@mela/native/ui/skeletons';
import { StatCard } from '@mela/native/ui/stat';
import { Card, cn, useThemeColor } from 'heroui-native';
import type { ReactNode } from 'react';
import { RefreshControl, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { EmptyLine, RowList, Section } from '../../shared/row-list';
import { TabScroll } from '../../shared/tab-scroll';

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
 * What buyers paid across the row, then what the organisation receives and Mela's fees, and the
 * orders, all time, each as a figure with its icon (decision 1015).
 */
function Figures({ sales }: FiguresProps) {
  const t = useTranslations('finance.figures');
  const locale = LANGUAGE_LOCALES[useLocale() === 'ne' ? 'ne' : 'en'];
  const fees = {
    ...sales.gross,
    amountMinor: sales.gross.amountMinor - sales.organiserReceives.amountMinor,
  };
  const figures = [
    {
      key: 'paid',
      icon: 'money',
      label: t('buyersPaid'),
      value: formatMoney(sales.gross),
      footnote: t('allTime'),
    },
    {
      key: 'receive',
      icon: 'bank',
      label: t('youReceive'),
      value: formatMoney(sales.organiserReceives),
      footnote: t('beforeProcessing'),
    },
    {
      key: 'fees',
      icon: 'percent',
      label: t('melaFees'),
      value: formatMoney(fees),
      footnote: t('allTime'),
    },
    {
      key: 'orders',
      icon: 'order',
      label: t('orders'),
      value: formatCount(sales.orderCount, locale),
      footnote: t('ticketsAndItems', { count: sales.itemCount }),
    },
  ] as const;

  return (
    <View className="flex-row flex-wrap gap-3">
      {figures.map(({ key, icon, label, value, footnote }) => (
        <StatCard
          accessibilityLabel={`${label}, ${value}, ${footnote}`}
          footnote={footnote}
          icon={icon}
          isHero={key === 'paid'}
          key={key}
          label={label}
          value={value}
        />
      ))}
    </View>
  );
}

type BalanceProps = Pick<FinanceScreenProps, 'hold' | 'timeZone'> & { balance: LedgerBalance };

/**
 * What Mela owes the organisation for money it collected, or is owed for door sales (decision
 * 463): what's available now as the section's figure, then what's still held for refunds, what
 * was collected, and the door fees not yet settled, each a row with its icon.
 */
function Balance({ balance, hold, timeZone }: BalanceProps) {
  const t = useTranslations('finance.payouts');
  const language = useLocale();
  const isOwed = balance.available.amountMinor < 0;

  return (
    <View className="gap-3">
      <Card accessible className="gap-1 p-5">
        <Text className="text-sm font-medium text-muted">{t('available')}</Text>
        <Text
          adjustsFontSizeToFit
          className="text-4xl font-bold text-foreground tabular-nums"
          numberOfLines={1}
        >
          {formatMoney(balance.available)}
        </Text>
        <Text className={cn('text-sm', isOwed ? 'text-warning' : 'text-muted')}>
          {isOwed ? t('availableOwed') : t('availableDetail')}
        </Text>
      </Card>
      <ListCard inset="leading">
        <ListRow
          leading={<IconTile name="hold" />}
          subtitle={
            balance.nextReleaseAt
              ? t('heldUntil', {
                  date: formatDateIn(balance.nextReleaseAt, { timeZone, language }),
                })
              : t('heldNone')
          }
          subtitleLines={2}
          title={t('held')}
          value={formatMoney(balance.held)}
        />
        <ListRow
          leading={<IconTile name="cash" />}
          title={t('collected')}
          value={formatMoney(balance.collected)}
        />
        {balance.boxOfficeFeesOwed.amountMinor > 0 && (
          <ListRow
            leading={<IconTile name="boxOffice" />}
            title={t('doorFees')}
            value={formatMoney(balance.boxOfficeFeesOwed)}
          />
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
          <ErrorState isFramed onRetry={props.onRetry} retry={t('retry')} title={t('failed')} />
        ) : (
          <StatsSkeleton count={3} />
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
