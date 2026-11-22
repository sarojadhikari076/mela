import type { BookingView, QuoteView } from '@mela/contracts';
import { formatMoney, whenInNepal } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Icon } from '@mela/native/ui/icon';
import { Section } from '@mela/native/ui/section';
import { Button, Card, Chip, Separator } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import type { QuoteChannel } from './booking-actions';
import { EmptyRow, SectionAction } from './booking-sections';

const BASIS_POINTS_IN_PERCENT = 100;
const IS_OPEN = new Set(['HELD', 'CONFIRMED']);

/**
 * What may be done with a booking's quote (doc 22, P1e): a new one from the card for a hold not
 * yet agreed; an open one shared, or recorded agreed in person. A change after agreement is
 * re-quoted by moving the date or the plates (P1g), and shared the same way.
 */
function quoteStepsFor(booking: BookingView, canWrite: boolean) {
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
        canQuote &&
        (quote ? (
          <SectionAction icon="refresh" label={t('again')} onPress={onMakeQuote} />
        ) : (
          <SectionAction icon="add" label={t('make')} onPress={onMakeQuote} />
        ))
      }
      title={t('title')}
    >
      {quote ? (
        <>
          <QuoteCard quote={quote} />
          {canShare && <QuoteShare booking={booking} quote={quote} {...share} />}
        </>
      ) : (
        <EmptyRow icon="quote" title={t('none')} />
      )}
    </Section>
  );
}

type QuoteCardProps = { quote: QuoteView };

/** The quote as the family reads it: each line, the total in large figures, then the advance. */
function QuoteCard({ quote }: QuoteCardProps) {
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
    <Card className="gap-3 p-4">
      {quote.lines.map((line, index) => (
        <View className="flex-row items-start justify-between gap-3" key={index}>
          <Text className="flex-1 text-sm text-foreground">
            {line.name}
            {line.quantity > 1 && (
              <Text className="text-sm text-muted">
                {` ${t('times', { quantity: line.quantity, unit: price(line.unitMinor) })}`}
              </Text>
            )}
          </Text>
          <Text className="text-sm text-foreground tabular-nums">{price(line.amountMinor)}</Text>
        </View>
      ))}
      <Separator />
      <View className="flex-row items-end justify-between gap-3">
        <Text className="pb-0.5 text-base font-medium text-foreground">{t('total')}</Text>
        <Text className="text-2xl font-semibold text-foreground tabular-nums">
          {price(quote.totalMinor)}
        </Text>
      </View>
      <Text className="text-xs text-muted">{notes}</Text>
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <Text className="text-sm font-medium text-foreground">
          {t('advance', { advance: price(quote.advanceMinor) })}
        </Text>
        {quote.acceptedAt && (
          <Chip color="success" size="sm" variant="soft">
            {t(quote.acceptedInPerson ? 'acceptedInPerson' : 'accepted', {
              when: whenInNepal(quote.acceptedAt, language),
            })}
          </Chip>
        )}
      </View>
    </Card>
  );
}

type QuoteShareProps = Pick<QuoteSectionProps, 'booking' | 'onShareQuote' | 'onAcceptInPerson'> & {
  quote: QuoteView;
};

/**
 * Texted from Mela, the one button that does it for them; or shared from the manager's own phone,
 * which costs nothing; or recorded as agreed in person.
 */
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
      <Text className="px-1 text-xs text-muted">
        {quote.textedAt
          ? t('texted', { when: whenInNepal(quote.textedAt, language) })
          : t('notTexted')}
      </Text>
      <Button
        isDisabled={booking.phone === null}
        onPress={() => {
          onShareQuote('sms');
        }}
      >
        <Icon name="message" size={17} tone="accent-foreground" />
        <Button.Label>{t('text')}</Button.Label>
      </Button>
      <View className="flex-row gap-2">
        {channels.map(([channel, label]) => (
          <Button
            className="flex-1"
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
      </View>
      <Button className="self-center" onPress={onAcceptInPerson} size="sm" variant="ghost">
        <Icon name="checkCircle" size={16} tone="default-foreground" />
        <Button.Label>{t('inPerson')}</Button.Label>
      </Button>
    </View>
  );
}
