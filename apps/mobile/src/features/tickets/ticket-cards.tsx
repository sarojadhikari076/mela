import type { OrderTickets } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { Card, cn } from 'heroui-native';
import { useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { TicketQr } from './ticket-qr';

type Ticket = OrderTickets['tickets'][number];

/** The page's margins, either side of a card. */
const MARGIN = 20;
/** The card's own padding, either side of its code. */
const PADDING = 20;
/** A code no wider than this, however wide the phone: wider reads no better at a door. */
const MOST = 280;

type TicketCardProps = { ticket: Ticket; position: number; total: number; width: number };

/** One ticket: its code, what it is and who for, and the code to read out if it won't scan. */
function TicketCard({ ticket, position, total, width }: TicketCardProps) {
  const t = useTranslations('order');
  const size = Math.min(width - PADDING * 2, MOST);

  return (
    <Card className="items-center gap-4 py-6" style={{ width }}>
      {total > 1 && (
        <Text className="text-sm font-medium text-muted">{t('ticketOf', { position, total })}</Text>
      )}
      {ticket.credential === null ? (
        <View className="items-center justify-center px-4" style={{ height: size }}>
          <Text className="text-center text-base text-danger">{t('noLongerValid')}</Text>
        </View>
      ) : (
        // White round the code in either theme: a scanner needs its quiet zone light.
        <View className="rounded-2xl bg-white p-2">
          <TicketQr
            label={t('qrFor', { name: ticket.name })}
            size={size - 16}
            value={ticket.credential}
          />
        </View>
      )}
      <View className="items-center gap-1 px-4">
        <Text className="text-center text-lg font-semibold text-foreground">{ticket.name}</Text>
        <Text className="text-center text-base text-muted">
          {t('holder', { name: ticket.holderName })}
        </Text>
        <Text className="text-center text-sm text-muted tabular-nums" selectable>
          {t('quote', { code: ticket.manualCode })}
        </Text>
      </View>
    </Card>
  );
}

type TicketCardsProps = { tickets: OrderTickets['tickets'] };

/**
 * An order's tickets as cards side by side, a swipe apart, with a dot for each under them, as
 * Wallet shows passes: the first one in reach at the door, and each one whole on screen.
 */
export function TicketCards({ tickets }: TicketCardsProps) {
  const t = useTranslations('order');
  const { width: screen } = useWindowDimensions();
  const width = screen - MARGIN * 2;
  const [shown, setShown] = useState(0);

  return (
    <View className="gap-3">
      <ScrollView
        className="-mx-5"
        contentContainerStyle={{ paddingHorizontal: MARGIN, gap: MARGIN }}
        decelerationRate="fast"
        horizontal
        onMomentumScrollEnd={({ nativeEvent }) => {
          setShown(Math.round(nativeEvent.contentOffset.x / (width + MARGIN)));
        }}
        showsHorizontalScrollIndicator={false}
        snapToInterval={width + MARGIN}
      >
        {tickets.map((ticket, index) => (
          <TicketCard
            key={ticket.id}
            position={index + 1}
            ticket={ticket}
            total={tickets.length}
            width={width}
          />
        ))}
      </ScrollView>
      {tickets.length > 1 && (
        <View
          accessibilityElementsHidden
          className="flex-row justify-center gap-1.5"
          importantForAccessibility="no-hide-descendants"
        >
          {tickets.map((ticket, index) => (
            <View
              className={cn(
                'size-1.5 rounded-full',
                index === shown ? 'bg-foreground' : 'bg-default',
              )}
              key={ticket.id}
            />
          ))}
        </View>
      )}
      <Text className="text-center text-sm text-muted">{t('showAtDoor')}</Text>
    </View>
  );
}
