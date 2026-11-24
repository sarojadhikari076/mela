import type { CurrencyCode, LedgerEntry } from '@mela/contracts';
import { formatDayMonthIn, formatMoney, formatTimeIn } from '@mela/i18n';
import type { IconName } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { PagedList } from '@mela/native/ui/paged-list';
import { ListRow } from '@mela/native/ui/row';
import type { RowMenu } from '@mela/native/ui/row-actions';
import { Button } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { countArgs, type ListTotal } from '../../shared/paging';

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
  /** The first page, which says how many entries there are in all. */
  total?: ListTotal;
  /** Opens the order an entry came from, from its long press (decision 1082). */
  onOpenOrder?: (orderId: string) => void;
};

type EntryLineProps = Pick<StatementScreenProps, 'onOpenOrder'> & {
  entry: LedgerEntry;
  timeZone: string;
  now: number;
};

/** Each kind of movement's icon: an order paid, money going back, a fee, a payout. */
const KIND_ICONS: Record<LedgerEntry['kind'], IconName> = {
  SALE_PROCEEDS: 'order',
  BOX_OFFICE_FEE: 'boxOffice',
  BOX_OFFICE_FEE_REVERSED: 'undo',
  REFUND: 'refund',
  PAYOUT: 'payout',
  PAYOUT_RETURNED: 'undo',
  BOX_OFFICE_FEE_PAID: 'cash',
  ADJUSTMENT: 'edit',
};

/**
 * One movement as a ledger line (decision 1015): what it was, its tile green when money came in;
 * when, and for which event and order, under it; the amount at the end, and until when it's held.
 */
function EntryLine({ entry, timeZone, now, onOpenOrder }: EntryLineProps) {
  const t = useTranslations('finance.statement');
  const cancel = useTranslations('slot');
  const { order } = entry;
  // A statement has no page of its own to open, so a long press offers the order behind a line.
  const menu: RowMenu | undefined =
    onOpenOrder && order
      ? {
          title: order.code,
          cancel: cancel('cancel'),
          actions: [
            {
              label: t('openOrder'),
              icon: 'chevronRight',
              onPress: () => {
                onOpenOrder(order.id);
              },
            },
          ],
        }
      : undefined;
  const language = useLocale();
  const zone = { timeZone, language };
  const isHeld = entry.availableAt !== null && Date.parse(entry.availableAt) > now;

  return (
    <ListRow
      leading={
        <IconTile
          name={KIND_ICONS[entry.kind]}
          tone={entry.amount.amountMinor < 0 ? 'neutral' : 'success'}
        />
      }
      menu={menu}
      subtitle={[
        isHeld && entry.availableAt
          ? t('heldUntil', { date: formatDayMonthIn(entry.availableAt, zone) })
          : '',
        `${formatDayMonthIn(entry.occurredAt, zone)}, ${formatTimeIn(entry.occurredAt, zone)}`,
        entry.event?.name ?? '',
        entry.order?.code ?? '',
        entry.memo,
      ]
        .filter((part) => part !== '')
        .join(' · ')}
      subtitleTone={isHeld ? 'warning' : 'muted'}
      title={t(`kind.${entry.kind}`)}
      value={formatMoney(entry.amount)}
    />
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
      emptyIcon="document"
      hasLeading
      keyOf={({ id }) => id}
      onMore={props.onMore}
      onRefresh={props.onRefresh}
      onRetry={props.onRetry}
      render={(entry) => (
        <EntryLine
          entry={entry}
          now={props.now}
          onOpenOrder={props.onOpenOrder}
          timeZone={props.timeZone}
        />
      )}
      rows={props.entries}
      summary={props.total === undefined ? undefined : t('count', countArgs(props.total))}
      top={
        <View className="gap-4">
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
