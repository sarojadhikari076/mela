'use client';

import { ArrowRight, Minus, Plus, Ticket } from '@gravity-ui/icons';
import { Button, Spinner, buttonVariants } from '@heroui/react';
import { attempt, checkoutsControllerCreate } from '@ticketpulse/api-client';
import type { PublicTicket } from '@ticketpulse/contracts';
import { formatMoney, formatPlural } from '@ticketpulse/i18n';
import { EventTicketList, type EventPageSection } from '@ticketpulse/ui';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';

import { browserApi, saveCheckoutToken } from '../../lib/browser-api';
import { Problem } from '../problem';
import { OptionField } from './option-field';

const UNREACHABLE = "We couldn't reach the server. Nothing has been reserved.";

/** Ticket id, then option id, then the chosen ids. */
type Choices = Record<string, Record<string, string[]>>;

function QuantityStepper({
  name,
  count,
  canAdd,
  onChange,
}: {
  name: string;
  count: number;
  canAdd: boolean;
  onChange: (direction: 1 | -1) => void;
}) {
  return (
    <div className="flex items-center gap-1">
      <Button
        isIconOnly
        aria-label={`One fewer ${name}`}
        isDisabled={count === 0}
        variant="tertiary"
        onPress={() => {
          onChange(-1);
        }}
      >
        <Minus aria-hidden />
      </Button>
      <span
        aria-label={`${name} quantity`}
        aria-live="polite"
        className="w-8 text-center font-semibold tabular-nums"
      >
        {count}
      </span>
      <Button
        isIconOnly
        aria-label={`One more ${name}`}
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

/** Prices stay the API's. This only says what the buyer wants, and the hold decides the truth. */
export function TicketPicker({
  eventSlug,
  fromPrice,
  sections,
  tickets,
}: {
  eventSlug: string;
  fromPrice: string | null;
  sections: EventPageSection[];
  tickets: PublicTicket[];
}) {
  const router = useRouter();
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [choices, setChoices] = useState<Choices>({});
  const [error, setError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isLeaving, leave] = useTransition();
  const clientKey = useRef<string | null>(null);
  const onSale = new Map(
    tickets.filter(({ state }) => state === 'ON_SALE').map((ticket) => [ticket.id, ticket]),
  );
  const selected = [...onSale.values()].filter(({ id }) => (quantities[id] ?? 0) > 0);
  const count = selected.reduce((sum, { id }) => sum + (quantities[id] ?? 0), 0);
  const subtotal = selected.reduce(
    (sum, { id, price }) => sum + price.amountMinor * (quantities[id] ?? 0),
    0,
  );
  // Next keeps this page's state while it's out of view, so a buyer who comes back has the same
  // basket. Their last attempt belongs to that checkout, and this one has to start its own.
  useEffect(() => {
    clientKey.current = null;
  }, []);

  const hasPricedChoice = selected.some(({ id, options }) =>
    options.some((option) =>
      option.choices.some(
        ({ id: choiceId, priceChange }) =>
          priceChange.amountMinor > 0 && choices[id]?.[option.id]?.includes(choiceId),
      ),
    ),
  );

  function change(ticket: PublicTicket, direction: 1 | -1) {
    const current = quantities[ticket.id] ?? 0;
    const next =
      direction === 1
        ? Math.max(current + 1, ticket.minPerOrder)
        : current <= ticket.minPerOrder
          ? 0
          : current - 1;

    clientKey.current = null;
    setQuantities({ ...quantities, [ticket.id]: Math.min(next, ticket.maxPerOrder) });
  }

  async function checkout() {
    const missing = selected.flatMap((ticket) =>
      ticket.options
        .filter((option) => option.isRequired && !choices[ticket.id]?.[option.id]?.length)
        .map((option) => `Choose ${option.name} for ${ticket.name}.`),
    );

    if (missing[0]) {
      setError(missing[0]);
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
            lines: selected.map(({ id }) => ({
              ticketTypeId: id,
              quantity: quantities[id] ?? 0,
              choiceIds: Object.values(choices[id] ?? {}).flat(),
            })),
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
      setError(result.ok ? UNREACHABLE : result.message);
      clientKey.current = null;
    }

    setIsSending(false);
  }

  const withControls = sections.map((section) => ({
    ...section,
    tickets: section.tickets.map((row) => {
      const ticket = onSale.get(row.id);

      if (!ticket) {
        return row;
      }

      const quantity = quantities[ticket.id] ?? 0;

      return {
        ...row,
        quantity: (
          <QuantityStepper
            canAdd={quantity < ticket.maxPerOrder}
            count={quantity}
            name={ticket.name}
            onChange={(direction) => {
              change(ticket, direction);
            }}
          />
        ),
        options: quantity > 0 && ticket.options.length > 0 && (
          <div className="grid gap-4 border-t border-separator pt-4 sm:grid-cols-2">
            {ticket.options.map((option) => (
              <OptionField
                key={option.id}
                chosen={choices[ticket.id]?.[option.id] ?? []}
                option={option}
                ticketName={ticket.name}
                onChange={(ids) => {
                  setChoices({
                    ...choices,
                    [ticket.id]: { ...choices[ticket.id], [option.id]: ids },
                  });
                }}
              />
            ))}
          </div>
        ),
      };
    }),
  }));

  return (
    <>
      <EventTicketList sections={withControls} />
      {onSale.size > 0 && (
        <div
          className={`fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/95 backdrop-blur-sm ${
            count === 0 ? 'lg:hidden' : ''
          }`}
        >
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-4 py-3 sm:px-8">
            {error && <Problem message={error} />}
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
                  <div className="flex flex-col">
                    <span className="text-sm text-muted">{formatPlural(count, 'ticket')}</span>
                    <span className="font-semibold tabular-nums">
                      {hasPricedChoice && 'From '}
                      {formatMoney({ amountMinor: subtotal, currency: 'GBP' })}
                      <span className="text-sm font-normal text-muted"> all fees included</span>
                    </span>
                  </div>
                  <Button
                    isPending={isSending || isLeaving}
                    size="lg"
                    onPress={() => void checkout()}
                  >
                    {({ isPending }) => (
                      <>
                        {isPending ? (
                          <Spinner color="current" size="sm" />
                        ) : (
                          <ArrowRight aria-hidden />
                        )}
                        Continue
                      </>
                    )}
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
