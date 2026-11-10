'use client';

import { ArrowRight, Minus, Plus, Ticket } from '@gravity-ui/icons';
import { Button, buttonVariants, Paragraph, Spinner } from '@heroui/react';
import { attempt, checkoutsControllerCreate } from '@mela/api-client';
import { DEFAULT_CURRENCY } from '@mela/contracts';
import type { PublicAddOn, PublicTicket } from '@mela/contracts';
import { formatMoney, formatPlural } from '@mela/i18n';
import {
  AnimatedNumber,
  type EventPageSection,
  type EventPageTicket,
  EventTicketList,
  Problem,
  Shown,
  swapFrom,
} from '@mela/ui';
import type { Route } from 'next';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';

import {
  addOnLimit,
  changeQuantity,
  EMPTY_ANSWER,
  findMissingAnswer,
  quantityOf,
  toLines,
  type Answer,
  type Basket,
  type ItemAnswers,
} from '../../lib/basket';
import { browserApi, deviceKey, saveCheckoutToken } from '../../lib/browser-api';
import { BotCheck } from '../bot-check';
/**
 * The only thing on this page that needs HeroUI's `Select`, `ListBox`, `Checkbox` and
 * `TextField`, and most baskets never show one: a question is asked per ticket type and most
 * tickets have none. Split out so a buyer downloads those components when a ticket with options
 * is actually in the basket (doc 18, Phase 6).
 */
const OptionField = dynamic(async () => (await import('../option-field')).OptionField);
import { StickyActionBar } from '../sticky-action-bar';

const asPounds = (amountMinor: number) => formatMoney({ amountMinor, currency: DEFAULT_CURRENCY });

// It can't promise that nothing was reserved: the server may have taken the hold and lost the
// reply. Trying again is safe, because the same client key returns the same checkout.
const UNREACHABLE = "We couldn't reach the server. Try again in a moment.";

export type QuantityStepperProps = {
  name: string;
  count: number;
  canAdd: boolean;
  onChange: (direction: 1 | -1) => void;
};

function QuantityStepper({ name, count, canAdd, onChange }: QuantityStepperProps) {
  return (
    <div className="flex items-center gap-1">
      <Button
        isIconOnly
        aria-label={`One fewer ${name}`}
        className="size-11"
        isDisabled={count === 0}
        variant="tertiary"
        onPress={() => {
          onChange(-1);
        }}
      >
        <Minus aria-hidden />
      </Button>
      <span aria-live="polite" className="w-8 text-center font-semibold tabular-nums">
        <span className="sr-only">{name}: </span>
        {count}
      </span>
      <Button
        isIconOnly
        aria-label={`One more ${name}`}
        className="size-11"
        isDisabled={!canAdd}
        variant="tertiary"
        onPress={() => {
          onChange(1);
        }}
      >
        <Plus aria-hidden />
      </Button>
    </div>
  );
}

export type ItemOptionsProps = {
  ticket: PublicTicket;
  items: ItemAnswers[];
  showMissing: boolean;
  onChange: (index: number, optionId: string, answer: Answer) => void;
};

/** What's asked about each item, so two of the same ticket can have different answers. */
function ItemOptions({ ticket, items, showMissing, onChange }: ItemOptionsProps) {
  return (
    <div className="flex flex-col gap-4">
      {items.map((item, index) => (
        <div key={index} className="flex flex-col gap-3 border-t border-separator pt-4">
          {items.length > 1 && (
            <Paragraph size="sm" className="font-medium">
              {ticket.name} {index + 1}
            </Paragraph>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {ticket.options.map((option) => {
              const answer = item[option.id] ?? EMPTY_ANSWER;
              const isMissing =
                showMissing &&
                option.isRequired &&
                answer.choiceIds.length === 0 &&
                answer.text === '';

              return (
                <OptionField
                  key={option.id}
                  answer={answer}
                  context={`${ticket.name} ${String(index + 1)}`}
                  error={isMissing ? 'This is needed' : undefined}
                  question={option}
                  onChange={(next) => {
                    onChange(index, option.id, next);
                  }}
                />
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Public by design: Turnstile's site key identifies the widget and is meant to be in the page.
 * Undefined until the owner has keys, and then the widget renders and the API starts asking for
 * a token — the two halves switch on together (doc 18, Phase 7 item 2).
 */
const BOT_CHECK_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export type TicketPickerProps = {
  eventSlug: string;
  fromPrice: string | null;
  sections: EventPageSection[];
  tickets: PublicTicket[];
  addOns: PublicAddOn[];
  addOnRows: EventPageTicket[];
};

/** Prices stay the API's. This only says what the buyer wants, and the hold decides the truth. */
/** The arrow goes out the way the buyer is going, not upwards. */
const LEAVES_RIGHT = swapFrom({ x: '0.5625rem' });

export function TicketPicker({
  eventSlug,
  fromPrice,
  sections,
  tickets,
  addOns,
  addOnRows,
}: TicketPickerProps) {
  const router = useRouter();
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
            ...(botCheckToken && { botCheckToken }),
          },
        }),
      UNREACHABLE,
    );

    if (result.ok && result.data) {
      const href = `/e/${eventSlug}/checkout/${result.data.id}` as Route;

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
      setError(result.ok ? UNREACHABLE : result.message);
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
        sections={
          extras.length > 0
            ? [...ticketSections, { title: 'Add to your order', tickets: extras }]
            : ticketSections
        }
      />
      {onSale.length > 0 && (
        <StickyActionBar isCompactOnly={count === 0} label="Your basket">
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
                  {fromPrice === 'Free' ? fromPrice : `From ${fromPrice ?? ''}`}
                </span>
                <a className={buttonVariants()} href="#tickets">
                  <Ticket aria-hidden />
                  Get tickets
                </a>
              </>
            ) : (
              <>
                <div className="flex min-w-0 flex-col">
                  <span className="text-sm text-muted">
                    {formatPlural(count, hasAddOn ? 'item' : 'ticket')}
                  </span>
                  {/* Doc 04: a quantity change rolls the total rather than swapping it, so the
                      figure that moved is the one the buyer just changed. */}
                  <span className="font-semibold">
                    {hasPricedChoice && 'From '}
                    <AnimatedNumber format={asPounds} value={subtotal} />
                    <span className="text-sm font-normal text-muted"> all fees included</span>
                  </span>
                </div>
                {/*
                  This button does not secure anything — it holds the tickets and leaves — so the
                  arrow goes out to the right rather than up, and it carries no stub: nothing is
                  being made yet (doc 14, decision 341). The arrow is after the label here, as it
                  is on `StartLink`, because an arrow meaning "onward" belongs at the end.
                */}
                <Button
                  className="press shrink-0"
                  isPending={isSending || isLeaving}
                  size="lg"
                  onPress={() => void checkout()}
                >
                  {({ isPending }) => {
                    const showing = isPending ? 'working' : 'ready';

                    return (
                      <>
                        <span className="swap-label">
                          <Shown is="ready" showing={showing}>
                            Continue
                          </Shown>
                          <Shown is="working" showing={showing}>
                            Holding&hellip;
                          </Shown>
                        </span>
                        <span aria-hidden className="swap-slot">
                          <Shown as={ArrowRight} from={LEAVES_RIGHT} is="ready" showing={showing} />
                          <Shown is="working" showing={showing}>
                            <Spinner color="current" size="sm" />
                          </Shown>
                        </span>
                        <span aria-hidden className="work-rail" />
                      </>
                    );
                  }}
                </Button>
              </>
            )}
          </div>
        </StickyActionBar>
      )}
    </>
  );
}
