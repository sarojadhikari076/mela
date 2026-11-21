import type { CurrencyCode, LedgerEntry } from '@mela/contracts';
import { formatDateIn, formatDateTimeIn, formatMoney } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Button } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { PagedList } from '../../shared/paged-list';

export type StatementScreenProps = {
  currencies: readonly CurrencyCode[];
  currency: CurrencyCode;
  onCurrency: (currency: CurrencyCode) => void;
  /** Undefined until the API has answered. */
  entries: LedgerEntry[] | undefined;
  timeZone: string;
  /** When the page opened, to tell what's still held. */
  now: number;
  /** A CSV on its way to the share sheet, so another can't start. */
  isSharing: boolean;
  onShareStatement: () => void;
  onShareDoorFees: () => void;
  failed: boolean;
  onRetry: () => void;
  hasMore: boolean;
  onMore: () => void;
  isRefreshing: boolean;
  onRefresh: () => void;
};

type EntryLineProps = { entry: LedgerEntry; timeZone: string; now: number };

/** One movement: what it was, for which event and order, when, and how much each way. */
function EntryLine({ entry, timeZone, now }: EntryLineProps) {
  const t = useTranslations('finance.statement');
  const language = useLocale();
  const isHeld = entry.availableAt !== null && Date.parse(entry.availableAt) > now;

  return (
    <View accessible className="gap-0.5 py-3">
      <View className="flex-row justify-between gap-3">
        <Text className="flex-1 text-base text-foreground">{t(`kind.${entry.kind}`)}</Text>
        <Text
          className={
            entry.amount.amountMinor < 0
              ? 'text-base text-foreground tabular-nums'
              : 'text-base font-medium text-success tabular-nums'
          }
        >
          {formatMoney(entry.amount)}
        </Text>
      </View>
      <Text className="text-sm text-muted" numberOfLines={2}>
        {[
          formatDateTimeIn(entry.occurredAt, { timeZone, language }),
          entry.event?.name ?? '',
          entry.order?.code ?? '',
          entry.memo,
        ]
          .filter((part) => part !== '')
          .join(' · ')}
      </Text>
      {isHeld && entry.availableAt && (
        <Text className="text-sm text-warning">
          {t('heldUntil', { date: formatDateIn(entry.availableAt, { timeZone, language }) })}
        </Text>
      )}
    </View>
  );
}

/**
 * Every movement between Mela and the organisation in one currency (decision 463), the latest
 * first, a page at a time: orders paid, refunds, door fees, payouts and their returns. The
 * statement and the door fees go to the share sheet as CSVs, as the dashboard downloads them.
 */
export function StatementScreen(props: StatementScreenProps) {
  const t = useTranslations('finance.statement');

  return (
    <PagedList
      failed={props.failed}
      hasMore={props.hasMore}
      isRefreshing={props.isRefreshing}
      keyOf={({ id }) => id}
      onMore={props.onMore}
      onRefresh={props.onRefresh}
      onRetry={props.onRetry}
      render={(entry) => <EntryLine entry={entry} now={props.now} timeZone={props.timeZone} />}
      rows={props.entries}
      top={
        <View className="gap-4 pb-2">
          {props.currencies.length > 1 && (
            <Choice
              label={t('currency')}
              onChange={props.onCurrency}
              options={props.currencies.map((code) => ({ value: code, label: code }))}
              value={props.currency}
            />
          )}
          <View className="flex-row gap-3">
            <Button
              className="flex-1"
              isDisabled={props.isSharing}
              onPress={props.onShareStatement}
              variant="secondary"
            >
              {t('shareStatement')}
            </Button>
            <Button
              className="flex-1"
              isDisabled={props.isSharing}
              onPress={props.onShareDoorFees}
              variant="secondary"
            >
              {t('shareDoorFees')}
            </Button>
          </View>
        </View>
      }
      words={{
        emptyTitle: t('empty.title'),
        emptyHint: t('empty.none'),
        failed: t('failed'),
        retry: t('retry'),
      }}
    />
  );
}
