'use client';

import { Disclosure, Paragraph } from '@heroui/react';
import type { CheckoutView } from '@ticketpulse/contracts';
import { formatLongDate, formatMoney, formatTime } from '@ticketpulse/i18n';
import { AnimatedNumber } from '@ticketpulse/ui';
import { useState } from 'react';

import { EventImage } from '../event-image';

export type EventHeadingProps = { checkout: CheckoutView };

function EventHeading({ checkout: { eventName, event } }: EventHeadingProps) {
  const { startsAt, timezone: timeZone, venueName, city, coverImageUrl } = event;

  return (
    <div className="flex items-center gap-3">
      {coverImageUrl && (
        <span className="relative size-14 shrink-0 overflow-hidden rounded-md">
          <EventImage sizes="56px" src={coverImageUrl} />
        </span>
      )}
      <div className="flex min-w-0 flex-col">
        <Paragraph className="font-semibold wrap-break-word">{eventName}</Paragraph>
        <Paragraph size="sm" className="text-muted">
          {formatLongDate(startsAt, { timeZone })}, {formatTime(startsAt, { timeZone })}
        </Paragraph>
        <Paragraph size="sm" className="truncate text-muted">
          {venueName}, {city}
        </Paragraph>
      </div>
    </div>
  );
}

export type LinesProps = { checkout: CheckoutView };

function Lines({ checkout }: LinesProps) {
  return (
    <>
      <ul className="flex flex-col gap-2 border-t border-separator pt-3">
        {checkout.lines.map((line) => (
          <li key={line.id} className="flex justify-between gap-4 text-sm">
            <span className="min-w-0">
              {line.quantity} × {line.name}
              {line.answers.map(({ question, answer }) => (
                <span key={question} className="block text-muted">
                  {question}: {answer}
                </span>
              ))}
            </span>
            <span className="shrink-0 tabular-nums">{formatMoney(line.total)}</span>
          </li>
        ))}
        {checkout.discount.amountMinor > 0 && (
          <li className="flex justify-between gap-4 text-sm text-success">
            <span>Promo code {checkout.promoCode}</span>
            <span className="tabular-nums">−{formatMoney(checkout.discount)}</span>
          </li>
        )}
        {checkout.bookingFee.amountMinor > 0 && (
          <li className="flex justify-between gap-4 text-sm text-muted">
            <span>Booking fee</span>
            <span className="tabular-nums">{formatMoney(checkout.bookingFee)}</span>
          </li>
        )}
      </ul>
      <Paragraph className="flex items-baseline justify-between gap-4 border-t border-separator pt-3 text-lg font-semibold">
        <span>Total</span>
        {/* Rolls when a promo code lands or an extra is added, so the change is seen, not found. */}
        <AnimatedNumber
          format={(amountMinor) => formatMoney({ ...checkout.total, amountMinor })}
          value={checkout.total.amountMinor}
        />
      </Paragraph>
    </>
  );
}

export type OrderSummaryProps = { checkout: CheckoutView };

/** Always in view on a wide screen, and one tap away on a phone, with the total always showing. */
export function OrderSummary({ checkout }: OrderSummaryProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Disclosure
        className="rounded-lg border border-border bg-surface lg:hidden"
        isExpanded={isOpen}
        onExpandedChange={setIsOpen}
      >
        <Disclosure.Heading>
          <Disclosure.Trigger className="flex w-full items-center justify-between gap-4 p-4 font-semibold">
            <span className="flex items-center gap-2 text-sm font-medium">
              {isOpen ? 'Hide order summary' : 'Show order summary'}
              <Disclosure.Indicator />
            </span>
            <span className="tabular-nums">{formatMoney(checkout.total)}</span>
          </Disclosure.Trigger>
        </Disclosure.Heading>
        <Disclosure.Content>
          <Disclosure.Body className="flex flex-col gap-3 px-4 pb-4">
            <EventHeading checkout={checkout} />
            <Lines checkout={checkout} />
          </Disclosure.Body>
        </Disclosure.Content>
      </Disclosure>

      <section
        aria-label="Order summary"
        className="hidden flex-col gap-3 rounded-lg border border-border bg-surface p-5 lg:flex"
      >
        <EventHeading checkout={checkout} />
        <Lines checkout={checkout} />
      </section>
    </>
  );
}
