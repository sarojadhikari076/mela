import {
  basketSummary,
  changeQuantity,
  firstMissingAnswer,
  quantityOf,
  toLines,
  type Basket,
} from '@mela/buyer-core';
import { languageOf, type PublicTicket } from '@mela/contracts';
import { useQuery } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import * as Haptics from 'expo-haptics';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'use-intl';

import { useBrandColourWhileFocused } from '../../shared/brand';
import { CloseButton } from '../../shared/close-button';
import { availabilityQuery, eventQuery } from '../../shared/public-events';

import { holdTickets } from './checkout-api';
import { deviceKey, keepCheckout } from './checkout-keys';
import { PickerScreen } from './picker-screen';
import { useRefusalWords } from './refusal-words';

/** Refusals that mean what's on sale changed under the buyer, so the sheet reads it afresh. */
const STOCK_CHANGED = new Set(['TICKETS_UNAVAILABLE', 'INSUFFICIENT_CAPACITY', 'BASKET_INVALID']);

type HoldArgs = { slug: string; onStockChanged: () => void };

/**
 * Holding a basket (doc 07): one `clientKey` an attempt, kept across a retry so a second press
 * returns the same checkout rather than a second hold, and made afresh once the basket changes.
 * Held, checkout opens over the sheet, so closing it comes back to the same basket.
 */
function useHold({ slug, onStockChanged }: HoldArgs) {
  const t = useTranslations('picker');
  const language = languageOf(useLocale());
  const router = useRouter();
  const refusalWords = useRefusalWords();
  const [isAsked, setIsAsked] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [isHolding, setIsHolding] = useState(false);
  const clientKey = useRef<string | null>(null);

  /** The basket changed: the last attempt was for another, and its problem no longer stands. */
  const changed = useCallback(() => {
    clientKey.current = null;
    setProblem(null);
  }, []);

  return {
    isAsked,
    problem,
    isHolding,
    changed,
    hold: async (basket: Basket, selected: PublicTicket[]) => {
      const unanswered = firstMissingAnswer(basket, selected);

      if (unanswered !== null) {
        setIsAsked(true);
        setProblem(
          t('missing', { question: unanswered.option.name, name: unanswered.ticket.name }),
        );
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        return;
      }

      clientKey.current ??= randomUUID();
      setIsHolding(true);
      setProblem(null);

      const lines = toLines(basket, selected);
      const result = await holdTickets({
        eventSlug: slug,
        lines,
        clientKey: clientKey.current,
        deviceKey: deviceKey(),
        language,
      });

      setIsHolding(false);

      if (!result.ok) {
        setProblem(refusalWords(result.refusal));
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);

        if (result.refusal.code !== null && STOCK_CHANGED.has(result.refusal.code)) {
          onStockChanged();
        }

        return;
      }

      keepCheckout(result.data.id, result.data.token, lines);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      router.push({ pathname: '/checkout/[id]', params: { id: result.data.id } });
    },
  };
}

type TicketPickerRouteProps = { slug: string };

/**
 * The picker's state (decision 1039). The basket is the storefront's own (`@mela/buyer-core`), so
 * it becomes the same lines the web would send.
 */
export function TicketPickerRoute({ slug }: TicketPickerRouteProps) {
  const t = useTranslations('picker');
  const router = useRouter();
  const event = useQuery(eventQuery(slug));
  const availability = useQuery(availabilityQuery(slug));

  useBrandColourWhileFocused(event.data?.brandColor);
  const [basket, setBasket] = useState<Basket>({});
  const holding = useHold({
    slug,
    onStockChanged: () => {
      void availability.refetch();
    },
  });
  // Back from a checkout, which leaving let go (decision 1053): Continue holds afresh, rather than
  // asking again for the checkout that's gone.
  useFocusEffect(holding.changed);

  const tickets = availability.data?.categories.flatMap((category) => category.tickets) ?? [];
  const addOns = availability.data?.addOns ?? [];
  const selected = [...tickets, ...addOns].filter(
    ({ id, state }) => state === 'ON_SALE' && quantityOf(basket, id) > 0,
  );
  const changed = (next: Basket) => {
    holding.changed();
    setBasket(next);
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: t('title'),
          headerLeft: () => (
            <CloseButton
              label={t('close')}
              onPress={() => {
                router.back();
              }}
            />
          ),
        }}
      />
      <PickerScreen
        availability={availability.data}
        basket={basket}
        isError={availability.isError}
        isHolding={holding.isHolding}
        missing={holding.isAsked ? firstMissingAnswer(basket, selected) : null}
        onAnswer={(ticket, index, optionId, answer) => {
          changed({
            ...basket,
            [ticket.id]: (basket[ticket.id] ?? []).map((item, position) =>
              position === index ? { ...item, [optionId]: answer } : item,
            ),
          });
        }}
        onChange={(ticket, direction, limit) => {
          changed(changeQuantity(basket, ticket, direction, limit, { addOns, tickets }));
        }}
        onContinue={() => {
          void holding.hold(basket, selected);
        }}
        onRetry={() => {
          void availability.refetch();
        }}
        problem={holding.problem}
        summary={basketSummary(basket, tickets, addOns)}
        timeZone={event.data?.timezone ?? 'UTC'}
      />
    </>
  );
}
