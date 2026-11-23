import { holdClock } from '@mela/buyer-core';
import type { CheckoutView } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Notice } from '@mela/native/ui/form-field';
import { Icon } from '@mela/native/ui/icon';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { useQuery } from '@tanstack/react-query';
import { Button, cn, Input, LinkButton, TextField } from 'heroui-native';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';

import { EventImage } from '../../shared/event-image';
import { useCardDate } from '../../shared/event-words';
import { eventQuery } from '../../shared/public-events';

type HoldPillProps = { expiresAt: string; onUp: () => void };

/**
 * The hold's clock (doc 07): only a display, since the server lets the tickets go whatever it
 * says. It turns amber under two minutes and says so once to a screen reader (WCAG 2.2.1), and at
 * zero asks the server, once a hold, whether it has really ended. It sits in the header with no
 * fill of its own: iOS gives a header item its own glass capsule, and a second one inside it reads
 * as a pill in a pill; Android's header items have none.
 */
export function HoldPill({ expiresAt, onUp }: HoldPillProps) {
  const t = useTranslations('checkout');
  const [now, setNow] = useState(Date.now);
  const asked = useRef<string | null>(null);
  const warned = useRef<string | null>(null);
  const { clock, isEnding, isUp } = holdClock(expiresAt, now);

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1_000);

    return () => {
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (isUp && asked.current !== expiresAt) {
      asked.current = expiresAt;
      onUp();
    }

    if (isEnding && !isUp && warned.current !== expiresAt) {
      warned.current = expiresAt;
      AccessibilityInfo.announceForAccessibility(t('holdWarning'));
    }
  }, [isUp, isEnding, expiresAt, onUp, t]);

  return (
    <View
      accessibilityLabel={t('heldFor', { clock })}
      accessibilityRole="timer"
      className="flex-row items-center gap-1.5 px-1.5"
    >
      <Icon
        name="hold"
        size={13}
        tone={isEnding ? 'warning-soft-foreground' : 'muted'}
        weight="semibold"
      />
      <Text
        className={cn(
          'text-[15px] font-semibold tabular-nums',
          isEnding ? 'text-warning-soft-foreground' : 'text-foreground',
        )}
      >
        {clock}
      </Text>
    </View>
  );
}

type EventLineProps = { checkout: CheckoutView };

/** What's being bought for: the event's artwork, when and where. */
export function EventLine({ checkout }: EventLineProps) {
  const cardDate = useCardDate();
  // The event page is behind the checkout, so its answer is already kept: the poster's colours are
  // the ones the buyer just saw (seeded by the event's id, as everywhere).
  const event = useQuery(eventQuery(checkout.eventSlug));

  return (
    <View className="flex-row items-center gap-3">
      <EventImage
        className="h-14 w-20 rounded-xl"
        poster={{ seed: event.data?.id ?? checkout.eventSlug }}
        url={checkout.event.coverImageUrl}
      />
      <View className="flex-1 gap-0.5">
        <Text className="text-base font-semibold text-foreground" numberOfLines={2}>
          {checkout.eventName}
        </Text>
        <Text className="text-sm text-muted" numberOfLines={1}>
          {cardDate({ startsAt: checkout.event.startsAt, timezone: checkout.event.timezone })} ·{' '}
          {checkout.event.venueName}
        </Text>
      </View>
    </View>
  );
}

type SummaryProps = {
  checkout: CheckoutView;
  onApplyPromo: (code: string) => Promise<string | null>;
  onRemovePromo: () => void;
};

/**
 * The order as the server priced it (rule 2 in doc 00): each line all-in, the discount, Mela's
 * booking fee and any SMS fee named as what they are (doc 04's honest prices), and the total.
 * A promo code is a link until it's wanted, so it never reads as a price to unlock.
 */
export function OrderSummary({ checkout, onApplyPromo, onRemovePromo }: SummaryProps) {
  const t = useTranslations('checkout');
  const [isAdding, setIsAdding] = useState(false);
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  return (
    <ListCard look="inset">
      {checkout.lines.map((line) => (
        <ListRow
          key={line.id}
          subtitle={line.choices.length > 0 ? line.choices.join(', ') : undefined}
          title={t('line', { quantity: line.quantity, name: line.name })}
          titleLines={2}
          value={formatMoney(line.total)}
        />
      ))}
      {checkout.promoCode !== null && (
        <ListRow
          onPress={onRemovePromo}
          pressOpens="action"
          subtitle={t('removePromo')}
          title={t('promoApplied', { code: checkout.promoCode })}
          value={`−${formatMoney(checkout.discount)}`}
          valueTone="success"
        />
      )}
      {checkout.bookingFee.amountMinor > 0 && (
        <ListRow title={t('bookingFee')} value={formatMoney(checkout.bookingFee)} />
      )}
      {checkout.messageFee.amountMinor > 0 && (
        <ListRow title={t('messageFee')} value={formatMoney(checkout.messageFee)} />
      )}
      <ListRow title={t('total')} value={formatMoney(checkout.total)} />
      {checkout.promoCode === null && (
        <View className="px-4 py-3">
          {isAdding ? (
            <View className="gap-2">
              <View className="flex-row items-start gap-2">
                <View className="flex-1">
                  <TextField isInvalid={problem !== null}>
                    <Input
                      accessibilityLabel={t('promoLabel')}
                      autoCapitalize="characters"
                      autoCorrect={false}
                      autoFocus
                      onChangeText={(text) => {
                        setCode(text);
                        setProblem(null);
                      }}
                      placeholder={t('promoLabel')}
                      value={code}
                    />
                  </TextField>
                </View>
                <Button
                  isDisabled={code.trim() === '' || isBusy}
                  onPress={() => {
                    setIsBusy(true);
                    void onApplyPromo(code.trim()).then((refused) => {
                      setIsBusy(false);
                      setProblem(refused);

                      if (refused === null) {
                        setIsAdding(false);
                        setCode('');
                      }
                    });
                  }}
                  variant="secondary"
                >
                  {t('apply')}
                </Button>
              </View>
              {problem !== null && <Text className="text-sm text-danger">{problem}</Text>}
            </View>
          ) : (
            <LinkButton
              className="self-start"
              onPress={() => {
                setIsAdding(true);
              }}
            >
              {t('addPromo')}
            </LinkButton>
          )}
        </View>
      )}
    </ListCard>
  );
}

type PayBarProps = {
  checkout: CheckoutView;
  problem: string | null;
  isPaying: boolean;
  onPay: () => void;
};

/**
 * The foot of checkout: the total, and the one button. A free order gets its tickets; one with
 * something to pay names the amount, and Stripe's sheet then offers Apple Pay or Google Pay first.
 */
export function PayBar({ checkout, problem, isPaying, onPay }: PayBarProps) {
  const t = useTranslations('checkout');
  const { bottom } = useSafeAreaInsets();
  const isFree = checkout.total.amountMinor === 0;

  return (
    <View
      className="gap-3 border-t border-separator bg-background px-5 pt-3"
      style={{ paddingBottom: Math.max(bottom, 16) }}
    >
      {problem !== null && <Notice status="danger" title={problem} />}
      <Button isDisabled={isPaying} onPress={onPay} size="lg">
        {isPaying
          ? t('paying')
          : isFree
            ? t('getFree')
            : t('pay', { total: formatMoney(checkout.total) })}
      </Button>
      {/* Only the wallet this phone has: Apple Pay on an iPhone, Google Pay on Android. */}
      {!isFree && (
        <Text className="text-center text-xs text-muted">
          {Platform.OS === 'ios' ? t('waysIos') : t('waysAndroid')}
        </Text>
      )}
    </View>
  );
}
