import type { CheckoutView } from '@mela/contracts';
import { useQuery } from '@tanstack/react-query';
import { createEventInCalendarAsync } from 'expo-calendar/legacy';
import { Stack, useRouter } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { Platform, Share } from 'react-native';
import { useTranslations } from 'use-intl';

import { useBrandColourWhileFocused } from '../../shared/brand';
import { CloseButton } from '../../shared/close-button';
import { calendarEntry, ticketsLink } from '../../shared/order-links';
import { eventQuery } from '../../shared/public-events';

import { HoldPill } from './checkout-parts';
import {
  CheckoutClosed,
  CheckoutDone,
  CheckoutLoading,
  Confirming,
  HoldEnded,
  StillChecking,
} from './checkout-states';
import { OpenCheckout } from './open-checkout';
import { useCheckout } from './use-checkout';

type Flow = ReturnType<typeof useCheckout>;

type HeaderProps = { flow: Flow; onClose: () => void };

/** Checkout's bar: Close at the start, and the hold's clock at the end while it's open. */
function CheckoutHeader({ flow, onClose }: HeaderProps) {
  const t = useTranslations('checkout');
  const { checkout, stage } = flow;

  return (
    <Stack.Screen
      options={{
        title: t('title'),
        headerLeft: () => <CloseButton label={t('close')} onPress={onClose} />,
        headerRight: () =>
          stage === 'open' && checkout && !flow.isConfirming && !flow.isAwaitingPayment ? (
            <HoldPill
              expiresAt={checkout.expiresAt}
              onUp={() => {
                void flow.refetch();
              }}
            />
          ) : null,
      }}
    />
  );
}

type DoneProps = { checkout: CheckoutView; code: string };

/** Bought: the tickets a tap away, then the calendar and sending them on. */
function Done({ checkout, code }: DoneProps) {
  const order = useTranslations('order');
  const router = useRouter();
  const event = useQuery(eventQuery(checkout.eventSlug));
  const token = checkout.orderToken ?? '';

  return (
    <CheckoutDone
      checkout={checkout}
      onCalendar={() => {
        if (event.data) {
          const entry = calendarEntry(
            { ...event.data, eventName: event.data.name },
            order('calendarNote', { code }),
          );

          createEventInCalendarAsync(entry).catch(() => undefined);
        }
      }}
      onShare={() => {
        const url = ticketsLink(code, token);
        const text = order('shareText', { event: checkout.eventName });

        Share.share(
          Platform.OS === 'ios' ? { message: text, url } : { message: `${text} ${url}` },
        ).catch(() => undefined);
      }}
      onTickets={() => {
        router.replace({ pathname: '/order/[code]', params: { code, token } });
      }}
    />
  );
}

type EndedProps = { flow: Flow; onChange: () => void };

/** The hold ran out: the same tickets held again in a tap, or back to choose others. */
function Ended({ flow, onChange }: EndedProps) {
  const router = useRouter();
  const [isHolding, setIsHolding] = useState(false);

  return (
    <HoldEnded
      canHoldAgain
      isBusy={isHolding}
      onChange={onChange}
      onHoldAgain={() => {
        setIsHolding(true);
        void flow.holdAgain().then((next) => {
          setIsHolding(false);

          if (next !== null) {
            router.replace({ pathname: '/checkout/[id]', params: { id: next } });
          }
        });
      }}
    />
  );
}

type StageProps = { flow: Flow; organiserName: string; onBack: () => void };

/** What the checkout's stage shows, as the server's own status says. */
function Stage({ flow, organiserName, onBack }: StageProps) {
  const { checkout, stage } = flow;

  if (stage === 'open' && checkout) {
    if (flow.isConfirming) {
      return <Confirming />;
    }

    return flow.isAwaitingPayment ? (
      <StillChecking
        onCheckAgain={() => {
          void flow.checkAgain();
        }}
      />
    ) : (
      <OpenCheckout checkout={checkout} flow={flow} organiserName={organiserName} />
    );
  }

  if (stage === 'done' && checkout?.orderCode != null) {
    return <Done checkout={checkout} code={checkout.orderCode} />;
  }

  if (stage === 'ended') {
    return <Ended flow={flow} onChange={onBack} />;
  }

  if (stage === 'missing' || stage === 'refunded' || stage === 'closed') {
    return <CheckoutClosed kind={stage} onBack={onBack} />;
  }

  return (
    <CheckoutLoading
      isError={stage === 'unreachable'}
      onRetry={() => {
        void flow.refetch();
      }}
    />
  );
}

/**
 * Leaving an open checkout lets its tickets go for the next buyer, as Change tickets does on the
 * web, however it's left: Close, Android's Back or a swipe down on iOS (decision 1053). Not once
 * money is moving, which the API refuses anyway (decision 620), nor once it's bought or ended.
 */
function useLetGoOnLeave(flow: Flow) {
  const isOpen =
    flow.stage === 'open' && !flow.isPaying && !flow.isConfirming && !flow.isAwaitingPayment;
  const { cancel } = flow.calls;
  // Read as the page goes, so it's the checkout as it is then, not as it was when it opened.
  const letGo = useEffectEvent(() => {
    if (isOpen) {
      void cancel();
    }
  });

  useEffect(
    () => () => {
      letGo();
    },
    [],
  );
}

type CheckoutRouteProps = { id: string };

/** A checkout from the picker or an ended hold's retry, through to its tickets (decision 1039). */
export function CheckoutRoute({ id }: CheckoutRouteProps) {
  const router = useRouter();
  const flow = useCheckout(id);

  useLetGoOnLeave(flow);
  const event = useQuery({
    ...eventQuery(flow.checkout?.eventSlug ?? ''),
    enabled: flow.checkout !== undefined,
  });

  // Checkout in the organiser's colour, as the storefront's is (decision 1080).
  useBrandColourWhileFocused(event.data?.brandColor);

  return (
    <>
      <CheckoutHeader
        flow={flow}
        onClose={() => {
          router.back();
        }}
      />
      <Stage
        flow={flow}
        onBack={() => {
          router.back();
        }}
        organiserName={event.data?.organiserName ?? ''}
      />
    </>
  );
}
