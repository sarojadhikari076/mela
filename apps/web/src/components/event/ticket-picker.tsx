'use client';

import { Ticket } from '@gravity-ui/icons';
import { buttonVariants } from '@heroui/react';
import { attempt, checkoutsControllerCreate } from '@mela/api-client';
import type { PublicAddOn, PublicAvailability, PublicTicket } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import {
  AnimatedNumber,
  type EventPageSection,
  type EventPageTicket,
  EventTicketList,
  Problem,
} from '@mela/ui';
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
import { browserApi, deviceKey, saveCheckoutToken } from '../../lib/browser-api';
import { BotCheck } from '../bot-check';
import { StickyActionBar } from '../sticky-action-bar';

import { ContinueButton } from './continue-button';
import { ItemOptions } from './item-options';
import { QuantityStepper } from './quantity-stepper';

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
  const asTotal = (amountMinor: number) => formatMoney({ amountMinor, currency });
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
    const result = await attempt(
      () =>
        checkoutsControllerCreate({
          client: browserApi,
          body: {
            eventSlug,
            clientKey: key,
            deviceKey: deviceKey(),
            lines: toLines(basket, selected),
            language,
            ...(botCheckToken && { botCheckToken }),
          },
        }),
      unreachable,
    );

    if (result.ok && result.data) {
      const href = `/e/${eventSlug}/checkout/${result.data.id}`;

      saveCheckoutToken(result.data.id, result.data.token);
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

  return (
    <>
      <EventTicketList
        feesNote={t('picker.inclFees')}
        sections={
          extras.length > 0
            ? [...ticketSections, { title: t('picker.addToOrder'), tickets: extras }]
            : ticketSections
        }
      />
      {onSale.length > 0 && (
        <StickyActionBar isCompactOnly={count === 0} label={t('picker.basket')}>
          {error && <Problem message={error} />}
          <BotCheck
            resetRef={resetBotCheck}
            siteKey={BOT_CHECK_SITE_KEY}
            onToken={setBotCheckToken}
          />
          <div className="flex items-center justify-between gap-4">
            {count === 0 ? (
              <>
                <span className="font-semibold">
                  {fromPrice &&
                    (fromPrice.amountMinor === 0
                      ? t('event.free')
                      : t('event.from', { price: formatMoney(fromPrice) }))}
                </span>
                <a className={buttonVariants()} href="#tickets">
                  <Ticket aria-hidden />
                  {t('picker.getTickets')}
                </a>
              </>
            ) : (
              <>
                <div className="flex min-w-0 flex-col">
                  {/* The note rides with the count: beside the total it wrapped mid-phrase on a phone. */}
                  <span className="text-sm text-muted">
                    {t(hasAddOn ? 'picker.items' : 'picker.tickets', { count })} ·{' '}
                    {t('picker.allIn')}
                  </span>
                  {/* Doc 04: a quantity change rolls the total rather than swapping it, so the
                      figure that moved is the one the buyer just changed. */}
                  <span className="font-semibold whitespace-nowrap">
                    {t.rich(hasPricedChoice ? 'picker.fromTotal' : 'picker.total', {
                      total: () => <AnimatedNumber format={asTotal} value={subtotal} />,
                    })}
                  </span>
                </div>
                <ContinueButton
                  isHolding={isSending || isLeaving}
                  onPress={() => void checkout()}
                />
              </>
            )}
          </div>
        </StickyActionBar>
      )}
    </>
  );
}
