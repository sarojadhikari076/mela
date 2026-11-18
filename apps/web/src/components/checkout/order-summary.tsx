'use client';

import { ChevronDown, Lock } from '@gravity-ui/icons';
import { Paragraph } from '@heroui/react';
import type { CheckoutView } from '@mela/contracts';
import { eventStart, formatMoney } from '@mela/i18n';
import { AnimatedNumber, EventDateText } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useId, useState, type ReactNode } from 'react';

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

export type OrderSummaryProps = {
  checkout: CheckoutView;
  /** Who the buyer is paying, said once, under the total. */
  organiser?: string | null;
  /** The promo code, inside the card rather than under it. */
  footer?: ReactNode;
};

/**
 * Always in view: beside the form on a wide screen, and pinned under the header on a phone, where
 * a tap opens the lines over the form rather than pushing it down. One region either way,
 * restyled rather than rendered twice (doc 04).
 */
export function OrderSummary({ checkout, organiser = null, footer }: OrderSummaryProps) {
  const t = useTranslations('checkout.summary');
  const [isOpen, setIsOpen] = useState(false);
  const body = useId();

  return (
    <section
      aria-label={t('region')}
      className="relative flex flex-col border-b border-border bg-surface max-sm:rounded-none sm:rounded-lg sm:border lg:gap-3 lg:p-5"
    >
      <button
        aria-controls={body}
        aria-expanded={isOpen}
        className="flex min-h-12 w-full items-center justify-between gap-4 rounded-lg px-4 py-2 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-focus lg:hidden"
        type="button"
        onClick={() => {
          setIsOpen((open) => !open);
        }}
      >
        <span className="flex items-center gap-2 text-sm font-medium">
          {t('show')}
          <ChevronDown
            aria-hidden
            className={`transition-transform motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`}
          />
        </span>
        <span className="tabular-nums">{formatMoney(checkout.total)}</span>
      </button>
      <div
        className={`flex-col gap-3 px-4 pb-4 max-lg:absolute max-lg:inset-x-0 max-lg:top-full max-lg:max-h-[70dvh] max-lg:overflow-y-auto max-lg:border-b max-lg:border-border max-lg:bg-surface max-lg:pt-1 max-lg:shadow-lg lg:flex lg:p-0 ${isOpen ? 'flex' : 'hidden'}`}
        id={body}
      >
        <EventHeading checkout={checkout} />
        <Lines checkout={checkout} />
        {footer}
        {organiser && (
          <Paragraph size="xs" className="flex items-center gap-1.5 text-muted">
            <Lock aria-hidden className="size-3.5 shrink-0" />
            {t('payingTo', { organiser })}
          </Paragraph>
        )}
      </div>
    </section>
  );
}
