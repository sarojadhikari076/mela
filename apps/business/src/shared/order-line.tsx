import type { OrderSummary } from '@mela/contracts';
import { formatDateTimeIn, formatMoney } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Chip } from 'heroui-native';
import { Pressable, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

export type OrderLineProps = {
  order: OrderSummary;
  /** The organisation's zone, which an order across events is read in (decision 597). */
  timeZone: string;
  /** Left off when every order shown is for one event, where it says nothing. */
  showsEvent: boolean;
  onOpen?: (orderId: string) => void;
};

/**
 * One order on a list: who bought and how much, then the code, the event and when, and its status
 * when it isn't simply paid. A box office sale needn't take a name (decision 458).
 */
export function OrderLine({ order, timeZone, showsEvent, onOpen }: OrderLineProps) {
  const t = useTranslations('orders');
  const language = useLocale();
  const name =
    order.buyerName.trim() || (order.doorPayment ? t('order.walkUp') : t('detail.guest'));

  return (
    <Pressable
      accessibilityRole={onOpen ? 'button' : undefined}
      className="flex-row items-center gap-3 py-3"
      disabled={!onOpen}
      onPress={() => onOpen?.(order.id)}
    >
      <View className="flex-1 gap-0.5">
        <Text className="text-base font-medium text-foreground" numberOfLines={1}>
          {name}
        </Text>
        <Text className="text-sm text-muted" numberOfLines={2}>
          {showsEvent ? `${order.code} · ${order.eventName}` : order.code}
        </Text>
      </View>
      <View className="items-end gap-1">
        <Text className="text-base text-foreground tabular-nums">{formatMoney(order.total)}</Text>
        {order.status === 'PAID' ? (
          <Text className="text-xs text-muted">
            {formatDateTimeIn(order.paidAt, { timeZone, language })}
          </Text>
        ) : (
          <Chip
            color={order.status === 'CANCELLED' ? 'danger' : 'warning'}
            size="sm"
            variant="soft"
          >
            {t(`order.status.${order.status}`)}
          </Chip>
        )}
      </View>
    </Pressable>
  );
}
