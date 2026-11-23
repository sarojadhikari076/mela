import type { OrderEvent } from '@mela/contracts';
import {
  describeOrderEvent,
  formatDayMonthIn,
  formatTimeIn,
  ORDER_EVENT_TONES,
  type OrderEventTone,
} from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Card, cn } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

/** Each kind's dot, from its tone: a sale or an entry green, money going back amber, an end red. */
const DOTS: Record<OrderEventTone, string> = {
  default: 'bg-muted',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
};

type MomentProps = { event: OrderEvent; currency: string; timeZone: string; isLast: boolean };

/** One thing that happened: its dot on the rail, what it was, and who and when, under it. */
function Moment({ event, currency, timeZone, isLast }: MomentProps) {
  const t = useTranslations('orders.order');
  const language = useLocale();
  // The dashboard's own sentences (decision 1021), so both say the same about an order.
  const { title, detail } = describeOrderEvent(event, currency, t);
  const zone = { timeZone, language };
  const when = `${formatDayMonthIn(event.occurredAt, zone)}, ${formatTimeIn(event.occurredAt, zone)}`;

  return (
    <View accessible className="flex-row gap-3">
      <View className="w-2.5 items-center">
        <View
          className={cn('mt-[7px] size-2.5 rounded-full', DOTS[ORDER_EVENT_TONES[event.type]])}
        />
        {!isLast && <View className="mt-1 w-px flex-1 bg-separator" />}
      </View>
      <View className={cn('flex-1 gap-0.5', !isLast && 'pb-4')}>
        <Text className="text-base font-medium text-foreground">{title}</Text>
        {detail !== null && detail !== '' && (
          <Text className="text-sm text-muted" numberOfLines={1}>
            {detail}
          </Text>
        )}
        <Text className="text-sm text-muted">{`${event.actorName} · ${when}`}</Text>
      </View>
    </View>
  );
}

type OrderTimelineProps = { events: readonly OrderEvent[]; currency: string; timeZone: string };

/**
 * What has happened to an order, newest first (decision 1015): each a dot on a rail, coloured
 * for what it meant, its sentence, and who did it when, as the dashboard's timeline reads.
 */
export function OrderTimeline({ events, currency, timeZone }: OrderTimelineProps) {
  return (
    <Card className="p-4">
      {events.map((event, index) => (
        <Moment
          currency={currency}
          event={event}
          isLast={index === events.length - 1}
          key={event.id}
          timeZone={timeZone}
        />
      ))}
    </Card>
  );
}
