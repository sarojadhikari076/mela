'use client';

import { ChevronDown } from '@gravity-ui/icons';
import { Paragraph } from '@heroui/react';
import type { CheckoutView } from '@mela/contracts';
import { eventStart, formatMoney } from '@mela/i18n';
import { AnimatedNumber, EventDateText } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useId, useState } from 'react';

import { EventImage } from '../event-image';

export type EventHeadingProps = { checkout: CheckoutView };

function EventHeading({ checkout: { eventName, event } }: EventHeadingProps) {
  const language = useLocale();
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
          <EventDateText date={eventStart(startsAt, { timeZone, language })} layout="stacked" />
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
  const t = useTranslations('checkout.summary');

  return (
    <>
      <ul className="flex flex-col gap-2 border-t border-separator pt-3">
        {checkout.lines.map((line) => (
          <li key={line.id} className="flex justify-between gap-4 text-sm">
            <span className="min-w-0">
              {t('line', { quantity: line.quantity, name: line.name })}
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
            <span>{t('promo', { code: checkout.promoCode ?? '' })}</span>
            <span className="tabular-nums">−{formatMoney(checkout.discount)}</span>
          </li>
        )}
        {checkout.bookingFee.amountMinor > 0 && (
          <li className="flex justify-between gap-4 text-sm text-muted">
            <span>{t('bookingFee')}</span>
            <span className="tabular-nums">{formatMoney(checkout.bookingFee)}</span>
          </li>
        )}
        {checkout.messageFee.amountMinor > 0 && (
          <li className="flex justify-between gap-4 text-sm text-muted">
            <span>{t('messageFee')}</span>
            <span className="tabular-nums">{formatMoney(checkout.messageFee)}</span>
          </li>
        )}
      </ul>
      <Paragraph className="flex items-baseline justify-between gap-4 border-t border-separator pt-3 text-lg font-semibold">
        <span>{t('total')}</span>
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

/**
 * Always in view on a wide screen, and one tap away on a phone, with the total always showing.
 * One region either way, restyled rather than rendered twice (doc 04): below `lg` a button opens
 * its body, and from `lg` the body is always shown and the button is gone.
 */
export function OrderSummary({ checkout }: OrderSummaryProps) {
  const t = useTranslations('checkout.summary');
  const [isOpen, setIsOpen] = useState(false);
  const body = useId();

  return (
    <section
      aria-label={t('region')}
      className="flex flex-col rounded-lg border border-border bg-surface lg:gap-3 lg:p-5"
    >
      <button
        aria-controls={body}
        aria-expanded={isOpen}
        className="flex w-full items-center justify-between gap-4 rounded-lg p-4 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-focus lg:hidden"
        type="button"
        onClick={() => {
          setIsOpen((open) => !open);
        }}
      >
        <span className="flex items-center gap-2 text-sm font-medium">
          {isOpen ? t('hide') : t('show')}
          <ChevronDown
            aria-hidden
            className={`transition-transform motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`}
          />
        </span>
        <span className="tabular-nums">{formatMoney(checkout.total)}</span>
      </button>
      <div
        className={`flex-col gap-3 px-4 pb-4 lg:flex lg:p-0 ${isOpen ? 'flex' : 'hidden'}`}
        id={body}
      >
        <EventHeading checkout={checkout} />
        <Lines checkout={checkout} />
      </div>
    </section>
  );
}
