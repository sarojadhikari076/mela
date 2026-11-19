'use client';

import { attempt, checkoutsControllerCreate } from '@mela/api-client';
import type { PublicAddOn, PublicAvailability, PublicTicket } from '@mela/contracts';
import { type EventPageSection, type EventPageTicket, EventTicketList } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState, useTransition } from 'react';

import { useRouter } from '../../i18n/navigation';
import {
  addOnLimit,
  changeQuantity,
  findMissingAnswer,
  quantityOf,
  toLines,
  type Answer,
  type Basket,
} from '../../lib/basket';
import { browserApi, deviceKey, saveCheckoutLines, saveCheckoutToken } from '../../lib/browser-api';
import { BotCheck } from '../bot-check';
import { StickyActionBar } from '../sticky-action-bar';

import { BasketSummary } from './basket-summary';
import { ItemOptions } from './item-options';
import { QuantityStepper } from './quantity-stepper';
import { useIsExpanded } from './use-expanded';

// It can't promise that nothing was reserved: the server may have taken the hold and lost the
// reply. Trying again is safe, because the same client key returns the same checkout.

/**
 * Public by design: Turnstile's site key identifies the widget and is meant to be in the page.
 * Undefined until the owner has keys, and then the widget renders and the API starts asking for
 * a token — the two halves switch on together (doc 18, Phase 7 item 2).
 */
const BOT_CHECK_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export type TicketPickerProps = {
  eventSlug: string;
  /** The cheapest ticket's all-in price, for the bar before anything is chosen. */
  fromPrice: PublicAvailability['fromPrice'];
  sections: EventPageSection[];
  tickets: PublicTicket[];
  addOns: PublicAddOn[];
  addOnRows: EventPageTicket[];
};

/**
 * Every price on an event is in its one currency (decision 430), so any ticket's says which. The bar
 * with the total only shows while something is on sale, so there is always one to ask.
 */
function currencyOf(onSale: readonly { price: { currency: string } }[]): string {
  return onSale[0]?.price.currency ?? '';
}

/** Prices stay the API's. This only says what the buyer wants, and the hold decides the truth. */
export function TicketPicker({
  eventSlug,
  fromPrice,
  sections,
  tickets,
  addOns,
  addOnRows,
}: TicketPickerProps) {
  const router = useRouter();
  const t = useTranslations();
  const language = useLocale();
  const unreachable = t('picker.unreachable');
  const [basket, setBasket] = useState<Basket>({});
  const [error, setError] = useState<string | null>(null);
  const [showMissing, setShowMissing] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [botCheckToken, setBotCheckToken] = useState<string | null>(null);
  const resetBotCheck = useRef<(() => void) | null>(null);
  const [isLeaving, leave] = useTransition();
  const clientKey = useRef<string | null>(null);
  const onSale = [...tickets, ...addOns].filter(({ state }) => state === 'ON_SALE');
  const selected = onSale.filter(({ id }) => quantityOf(basket, id) > 0);
  const count = selected.reduce((sum, { id }) => sum + quantityOf(basket, id), 0);
  const subtotal = selected.reduce(
    (sum, { id, price }) => sum + price.amountMinor * quantityOf(basket, id),
    0,
  );
  const currency = currencyOf(onSale);
  const hasAddOn = selected.some(({ id }) => addOns.some((addOn) => addOn.id === id));
  // Next keeps this page's state while it's out of view, so a buyer who comes back has the same
  // basket. Their last attempt belongs to that checkout, and this one has to start its own.
  useEffect(() => {
    clientKey.current = null;
  }, []);

  const hasPricedChoice = selected.some(({ id, options }) =>
    (basket[id] ?? []).some((item) =>
      options.some((option) =>
        option.choices.some(
          ({ id: choiceId, priceChange }) =>
            priceChange.amountMinor > 0 && item[option.id]?.choiceIds.includes(choiceId),
        ),
      ),
    ),
  );

  function change(ticket: PublicTicket, direction: 1 | -1, limit: number) {
    clientKey.current = null;
    setBasket(changeQuantity(basket, ticket, direction, limit, { addOns, tickets }));
  }

  function answer(ticket: PublicTicket, index: number, optionId: string, next: Answer) {
    clientKey.current = null;
    setError(null);
    setBasket({
      ...basket,
      [ticket.id]: (basket[ticket.id] ?? []).map((item, position) =>
        position === index ? { ...item, [optionId]: next } : item,
      ),
    });
  }

  async function checkout() {
    const missing = findMissingAnswer(basket, selected);

    if (missing) {
      setShowMissing(true);
      setError(missing);
      return;
    }

    clientKey.current ??= crypto.randomUUID();
    setError(null);
    setIsSending(true);

    const key = clientKey.current;
    const lines = toLines(basket, selected);
    const result = await attempt(
      () =>
        checkoutsControllerCreate({
          client: browserApi,
          body: {
            eventSlug,
            clientKey: key,
            deviceKey: deviceKey(),
            lines,
            language,
            ...(botCheckToken && { botCheckToken }),
          },
        }),
      unreachable,
    );

    if (result.ok && result.data) {
      const href = `/e/${eventSlug}/checkout/${result.data.id}`;

      saveCheckoutToken(result.data.id, result.data.token);
      saveCheckoutLines(result.data.id, lines);
      // A transition ends by itself when the page arrives, so nothing is left spinning behind it.
      leave(() => {
        router.push(href);
      });
    } else {
      // The key is kept on purpose. The server may have created the checkout and taken the hold
      // before the reply was lost, which `attempt` reports as `status: null`, and a 5xx can leave
      // the same doubt. Retrying under the same key returns that very checkout, because
      // `findByClientKey` is unique per event. A fresh key would read as a second purchase and
      // take a second hold on the same capacity, which is what this key exists to prevent. Every
      // basket change above clears the key already, so a changed order still starts its own.
      setError(result.ok ? unreachable : result.message);
      // A Turnstile token can only be spent once, so a failed attempt needs a new one before the
      // buyer can press again.
      resetBotCheck.current?.();
      setBotCheckToken(null);
    }

    setIsSending(false);
  }

  function withControls(row: EventPageTicket, ticket: PublicTicket, limit: number) {
    if (ticket.state !== 'ON_SALE') {
      return row;
    }

    const items = basket[ticket.id] ?? [];

    return {
      ...row,
      quantity: (
        <QuantityStepper
          canAdd={items.length < limit}
          count={items.length}
          name={ticket.name}
          onChange={(direction) => {
            change(ticket, direction, limit);
          }}
        />
      ),
      options: items.length > 0 && ticket.options.length > 0 && (
        <ItemOptions
          items={items}
          showMissing={showMissing}
          ticket={ticket}
          onChange={(index, optionId, next) => {
            answer(ticket, index, optionId, next);
          }}
        />
      ),
    };
  }

  const byId = new Map(tickets.map((ticket) => [ticket.id, ticket]));
  const ticketSections = sections.map((section) => ({
    ...section,
    tickets: section.tickets.map((row) => {
      const ticket = byId.get(row.id);

      return ticket ? withControls(row, ticket, ticket.maxPerOrder) : row;
    }),
  }));
  const extras = addOnRows.flatMap((row) => {
    const addOn = addOns.find(({ id }) => id === row.id);
    const limit = addOn ? addOnLimit(addOn, basket, tickets) : 0;

    return addOn && limit > 0 ? [withControls(row, addOn, limit)] : [];
  });

  const paid = tickets.filter(({ state, price }) => state === 'ON_SALE' && price.amountMinor > 0);
  const isExpanded = useIsExpanded();
  const summary = {
    fromPrice,
    fromPaidPrice:
      paid.toSorted((a, b) => a.price.amountMinor - b.price.amountMinor)[0]?.price ?? null,
    count,
    subtotal,
    currency,
    hasAddOn,
    hasPricedChoice,
    error,
    isHolding: isSending || isLeaving,
    onContinue: () => void checkout(),
  };

  // The basket is the panel's footer where the page has two columns and the bar on a phone
  // (decision 791). Each is hidden where the other shows, so only one is ever read out. A sticky
  // child stops short of its scroll area by that area's padding, so the footer's offset is the
  // padding's negative, which seats it on the panel's edge with its own 1rem under the button.
  return (
    <>
      <EventTicketList
        density="panel"
        sections={
          extras.length > 0
            ? [...ticketSections, { title: t('picker.addToOrder'), tickets: extras }]
            : ticketSections
        }
      />
      <BotCheck resetRef={resetBotCheck} siteKey={BOT_CHECK_SITE_KEY} onToken={setBotCheckToken} />
      {onSale.length > 0 && (
        <>
          {isExpanded !== false && (
            <div
              aria-label={t('picker.basket')}
              className="hidden @expanded:sticky @expanded:-bottom-5 @expanded:-mx-5 @expanded:-mb-5 @expanded:mt-2 @expanded:flex @expanded:flex-col @expanded:gap-2 @expanded:border-t @expanded:border-separator @expanded:bg-surface @expanded:px-5 @expanded:py-4"
              role="region"
            >
              <BasketSummary place="panel" {...summary} />
            </div>
          )}
          {isExpanded !== true && (
            <StickyActionBar isCompactOnly label={t('picker.basket')}>
              <BasketSummary place="bar" {...summary} />
            </StickyActionBar>
          )}
        </>
      )}
    </>
  );
}
