import type { CurrencyCode, LedgerBalance, LedgerSummary, SalesSummary } from '@mela/contracts';
import { formatCount, formatDateIn, formatMoney } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Button, Card, Spinner, useThemeColor } from 'heroui-native';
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

type FigureProps = { label: string; value: string; detail: string };

/** One of the money's headline figures, with what it covers. */
function Figure({ label, value, detail }: FigureProps) {
  return (
    <Card className="flex-1">
      <Card.Body accessible className="gap-1">
        <Text className="text-sm text-muted">{label}</Text>
        <Text className="text-xl font-semibold text-foreground tabular-nums">{value}</Text>
        <Text className="text-xs text-muted">{detail}</Text>
      </Card.Body>
    </Card>
  );
}

type FiguresProps = { sales: SalesSummary };

/** What buyers paid, what the organisation receives, Mela's fees and the orders, all time. */
function Figures({ sales }: FiguresProps) {
  const t = useTranslations('finance.figures');
  const fees = {
    ...sales.gross,
    amountMinor: sales.gross.amountMinor - sales.organiserReceives.amountMinor,
  };

  return (
    <View className="gap-3">
      <View className="flex-row gap-3">
        <Figure detail={t('allTime')} label={t('buyersPaid')} value={formatMoney(sales.gross)} />
        <Figure
          detail={t('beforeProcessing')}
          label={t('youReceive')}
          value={formatMoney(sales.organiserReceives)}
        />
      </View>
      <View className="flex-row gap-3">
        <Figure detail={t('allTime')} label={t('melaFees')} value={formatMoney(fees)} />
        <Figure
          detail={t('ticketsAndItems', { count: sales.itemCount })}
          label={t('orders')}
          value={formatCount(sales.orderCount)}
        />
      </View>
    </View>
  );
}

type BalanceProps = Pick<FinanceScreenProps, 'hold' | 'timeZone'> & { balance: LedgerBalance };

/**
 * What Mela owes the organisation for money it collected, or is owed for door sales (decision
 * 463): what's available now, what's still held for refunds, and the door fees not yet settled.
 */
function Balance({ balance, hold, timeZone }: BalanceProps) {
  const t = useTranslations('finance.payouts');
  const language = useLocale();
  const isOwed = balance.available.amountMinor < 0;

  return (
    <Card>
      <Card.Body className="gap-3">
        <View accessible className="gap-0.5">
          <Text className="text-sm text-muted">{t('available')}</Text>
          <Text className="text-3xl font-semibold text-foreground tabular-nums">
            {formatMoney(balance.available)}
          </Text>
          <Text className={isOwed ? 'text-sm text-warning' : 'text-sm text-muted'}>
            {isOwed ? t('availableOwed') : t('availableDetail')}
          </Text>
        </View>
        <View accessible className="flex-row justify-between gap-3">
          <Text className="flex-1 text-base text-foreground">{t('held')}</Text>
          <Text className="text-base text-foreground tabular-nums">
            {formatMoney(balance.held)}
          </Text>
        </View>
        <Text className="text-sm text-muted">
          {balance.nextReleaseAt
            ? t('heldUntil', { date: formatDateIn(balance.nextReleaseAt, { timeZone, language }) })
            : t('heldNone')}
        </Text>
        <View accessible className="flex-row justify-between gap-3">
          <Text className="flex-1 text-base text-foreground">{t('collected')}</Text>
          <Text className="text-base text-foreground tabular-nums">
            {formatMoney(balance.collected)}
          </Text>
        </View>
        {balance.boxOfficeFeesOwed.amountMinor > 0 && (
          <View accessible className="flex-row justify-between gap-3">
            <Text className="flex-1 text-base text-foreground">{t('doorFees')}</Text>
            <Text className="text-base text-foreground tabular-nums">
              {formatMoney(balance.boxOfficeFeesOwed)}
            </Text>
          </View>
        )}
        {hold && (
          <Text className="text-sm text-muted">
            {hold.basis === 'EVENT_END'
              ? t('holdNote', { days: hold.days })
              : t('holdNotePayment', { days: hold.days })}
          </Text>
        )}
      </Card.Body>
    </Card>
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
            title: t('statement.title'),
            description: t('statement.hint'),
            onPress: props.onStatement,
          },
          ...(props.showsTax
            ? [
                {
                  key: 'tax',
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
        <View className="gap-3">
          <Text className="text-base text-foreground">{t('failed')}</Text>
          <Button className="self-start" onPress={props.onRetry} variant="secondary">
            {t('retry')}
          </Button>
        </View>
      ) : (
        <Spinner />
      )}
      {balance && <Payouts {...props} balance={balance} />}
      {balance === null && (
        <Section title={t('payouts.title')}>
          <EmptyLine hint={t('payouts.emptyHint')} title={t('payouts.emptyTitle')} />
        </Section>
      )}
    </TabScroll>
  );
}
