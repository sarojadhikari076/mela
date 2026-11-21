import type { BookingView, QuoteView } from '@mela/contracts';
import { formatMoney, whenInNepal } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Button, Card, Chip, Separator } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import type { QuoteChannel } from './booking-actions';
import { Section } from './booking-sections';

const BASIS_POINTS_IN_PERCENT = 100;
const IS_OPEN = new Set(['HELD', 'CONFIRMED']);

/**
 * What may be done with a booking's quote (doc 22, P1e): a new one from the card for a hold not
 * yet agreed; an open one shared, or recorded agreed in person. A change after agreement is
 * re-quoted by moving the date or the plates (P1g), and shared the same way.
 */
export function quoteStepsFor(booking: BookingView, canWrite: boolean) {
  const isAgreed = booking.advanceMinor !== null;

  return {
    canQuote: canWrite && booking.status === 'HELD' && !isAgreed,
    canShare: canWrite && IS_OPEN.has(booking.status) && booking.quote?.acceptedAt === null,
  };
}

type QuoteSectionProps = {
  booking: BookingView;
  canWrite: boolean;
  onMakeQuote: () => void;
  onShareQuote: (channel: QuoteChannel) => void;
  onAcceptInPerson: () => void;
};

/**
 * The booking's quote: its lines, one all-in total with the VAT inside it, and the advance that
 * confirms the booking; then how it reaches the family, a Nepali link texted from Mela or shared
 * from the manager's own phone into WhatsApp or Viber (doc 22's sixth rule; decision 998).
 */
export function QuoteSection({ booking, canWrite, onMakeQuote, ...share }: QuoteSectionProps) {
  const t = useTranslations('bookings.quote');
  const { quote } = booking;
  const { canQuote, canShare } = quoteStepsFor(booking, canWrite);

  if (!quote && booking.status !== 'HELD') {
    return null;
  }

  return (
    <Section
      action={
        canQuote && (
          <Button onPress={onMakeQuote} size="sm" variant={quote ? 'ghost' : 'primary'}>
            {t(quote ? 'again' : 'make')}
          </Button>
        )
      }
      title={t('title')}
    >
      <Card>
        <Card.Body className="gap-3">
          {quote ? (
            <>
              <QuoteLines quote={quote} />
              {canShare && <QuoteShare booking={booking} quote={quote} {...share} />}
            </>
          ) : (
            <Text className="text-sm text-muted">{t('none')}</Text>
          )}
        </Card.Body>
      </Card>
    </Section>
  );
}

type QuoteLinesProps = { quote: QuoteView };

function QuoteLines({ quote }: QuoteLinesProps) {
  const t = useTranslations('bookings.quote');
  const language = useLocale();
  const price = (amountMinor: number) => formatMoney({ amountMinor, currency: quote.currency });
  const notes = [
    quote.vatRateBp > 0
      ? t('vatInside', {
          vat: price(quote.vatMinor),
          rate: quote.vatRateBp / BASIS_POINTS_IN_PERCENT,
        })
      : t('noVat'),
    quote.peakName ? t('peak', { name: quote.peakName }) : null,
    quote.plates > 0 && quote.plates === quote.minimumPlates ? t('minimum') : null,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <>
      {quote.lines.map((line, index) => (
        <View key={index} className="flex-row items-start justify-between gap-3">
          <Text className="flex-1 text-sm text-foreground">
            {line.name}
            {line.quantity > 1 && (
              <Text className="text-sm text-muted">
                {` ${t('times', { quantity: line.quantity, unit: price(line.unitMinor) })}`}
              </Text>
            )}
          </Text>
          <Text className="text-sm tabular-nums text-foreground">{price(line.amountMinor)}</Text>
        </View>
      ))}
      <Separator />
      <View className="flex-row items-baseline justify-between gap-3">
        <Text className="text-base font-medium text-foreground">{t('total')}</Text>
        <Text className="text-xl font-semibold tabular-nums text-foreground">
          {price(quote.totalMinor)}
        </Text>
      </View>
      <Text className="text-xs text-muted">{notes}</Text>
      <Text className="text-sm text-foreground">
        {t('advance', { advance: price(quote.advanceMinor) })}
      </Text>
      {quote.acceptedAt && (
        <Chip className="self-start" color="success" size="sm" variant="soft">
          {t(quote.acceptedInPerson ? 'acceptedInPerson' : 'accepted', {
            when: whenInNepal(quote.acceptedAt, language),
          })}
        </Chip>
      )}
    </>
  );
}

type QuoteShareProps = Pick<QuoteSectionProps, 'booking' | 'onShareQuote' | 'onAcceptInPerson'> & {
  quote: QuoteView;
};

/** Texted from Mela, or shared from the manager's own phone, which costs nothing. */
function QuoteShare({ booking, quote, onShareQuote, onAcceptInPerson }: QuoteShareProps) {
  const t = useTranslations('bookings.quote');
  const language = useLocale();
  const channels = [
    ['whatsapp', t('whatsapp')],
    ['viber', t('viber')],
    ['share', t('share')],
  ] as const;

  return (
    <View className="gap-3">
      <Text className="text-xs text-muted">
        {quote.textedAt
          ? t('texted', { when: whenInNepal(quote.textedAt, language) })
          : t('notTexted')}
      </Text>
      <View className="flex-row flex-wrap gap-2">
        <Button
          isDisabled={booking.phone === null}
          onPress={() => {
            onShareQuote('sms');
          }}
          size="sm"
        >
          {t('text')}
        </Button>
        {channels.map(([channel, label]) => (
          <Button
            key={channel}
            onPress={() => {
              onShareQuote(channel);
            }}
            size="sm"
            variant="secondary"
          >
            {label}
          </Button>
        ))}
        <Button onPress={onAcceptInPerson} size="sm" variant="tertiary">
          {t('inPerson')}
        </Button>
      </View>
    </View>
  );
}
