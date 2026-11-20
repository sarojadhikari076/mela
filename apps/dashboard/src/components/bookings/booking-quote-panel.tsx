'use client';

import { CircleCheck, Copy, FileText, Smartphone } from '@gravity-ui/icons';
import { Button, buttonVariants, Paragraph, toast } from '@heroui/react';
import {
  bookingQuotesControllerAcceptInPerson,
  bookingQuotesControllerText,
} from '@mela/api-client';
import {
  languageOf,
  toCurrencyCode,
  type BookingView,
  type QuoteView,
  type VenueSetup,
} from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { StatusChip } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { whenInNepal } from '../../lib/booking-format';
import { browserApi } from '../../lib/browser/browser-api';
import { familyWords } from '../../lib/family-words';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { useVenueCall } from '../../shared/forms/venue-sheet';
import { Panel } from '../../shared/panel';

import { QuoteSheet } from './quote-sheet';

const BASIS_POINTS_IN_PERCENT = 100;

const IS_OPEN = new Set(['HELD', 'CONFIRMED']);

/**
 * A new quote from the card is for a held booking not yet agreed; a change after agreement is
 * re-quoted by moving the date or the plates (P1g), and its open quote is shared the same way.
 */
function whatMayBeDone(booking: BookingView, canWrite: boolean) {
  const isAgreed = booking.advanceMinor !== null;

  return {
    canQuote: canWrite && booking.status === 'HELD' && !isAgreed,
    canShare: canWrite && IS_OPEN.has(booking.status) && booking.quote?.acceptedAt === null,
  };
}

export type BookingQuotePanelProps = {
  organizationId: string;
  booking: BookingView;
  setup: VenueSetup;
  canWrite: boolean;
};

/**
 * The booking's quote (doc 22, P1e): its lines, one all-in total with the VAT inside it, and the
 * advance that confirms the booking. Sent as a Nepali link, texted from here or shared from the
 * manager's own phone into WhatsApp or Viber, and accepted by the family with an SMS code, or
 * recorded here by staff when the family agreed in person (decision 736).
 */
export function BookingQuotePanel({
  organizationId,
  booking,
  setup,
  canWrite,
}: BookingQuotePanelProps) {
  const t = useTranslations('bookings.quote');
  const [isQuoting, setQuoting] = useState(false);
  const { quote } = booking;
  const { canQuote, canShare } = whatMayBeDone(booking, canWrite);

  if (!quote && booking.status !== 'HELD') {
    return null;
  }

  return (
    <Panel
      action={
        canQuote && (
          <Button
            size="sm"
            variant={quote ? 'secondary' : 'primary'}
            onPress={() => {
              setQuoting(true);
            }}
          >
            <FileText aria-hidden />
            {t(quote ? 'again' : 'make')}
          </Button>
        )
      }
      title={t('title')}
    >
      {quote ? (
        <QuoteBody
          booking={booking}
          canShare={canShare}
          organizationId={organizationId}
          quote={quote}
        />
      ) : (
        <Paragraph className="text-muted" size="sm">
          {t('none')}
        </Paragraph>
      )}
      {isQuoting && (
        <QuoteSheet
          booking={booking}
          organizationId={organizationId}
          setup={setup}
          onClose={() => {
            setQuoting(false);
          }}
        />
      )}
    </Panel>
  );
}

type QuoteBodyProps = {
  organizationId: string;
  booking: BookingView;
  quote: QuoteView;
  canShare: boolean;
};

function QuoteBody({ organizationId, booking, quote, canShare }: QuoteBodyProps) {
  const t = useTranslations('bookings.quote');
  const language = languageOf(useLocale());
  const currency = toCurrencyCode(quote.currency);
  const price = (amountMinor: number) => formatMoney({ amountMinor, currency });

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-1 text-sm">
        {quote.lines.map((line, index) => (
          <li key={index} className="flex gap-2">
            <span className="grow">
              {line.name}
              {line.quantity > 1 && (
                <span className="text-muted">
                  {' '}
                  {t('times', { quantity: line.quantity, unit: price(line.unitMinor) })}
                </span>
              )}
            </span>
            <span className="tabular-nums">{price(line.amountMinor)}</span>
          </li>
        ))}
      </ul>
      <div className="flex items-baseline justify-between border-t border-separator pt-3">
        <span className="font-medium">{t('total')}</span>
        <span className="text-xl font-semibold tabular-nums">{price(quote.totalMinor)}</span>
      </div>
      <Paragraph className="text-muted" size="xs">
        {quote.vatRateBp > 0
          ? t('vatInside', {
              vat: price(quote.vatMinor),
              rate: quote.vatRateBp / BASIS_POINTS_IN_PERCENT,
            })
          : t('noVat')}
        {quote.peakName && ` ${t('peak', { name: quote.peakName })}`}
        {quote.plates > 0 && quote.plates === quote.minimumPlates && ` ${t('minimum')}`}
      </Paragraph>
      <Paragraph size="sm">{t('advance', { advance: price(quote.advanceMinor) })}</Paragraph>
      {quote.acceptedAt ? (
        <StatusChip className="self-start" tone="live">
          {t(quote.acceptedInPerson ? 'acceptedInPerson' : 'accepted', {
            when: whenInNepal(quote.acceptedAt, language),
          })}
        </StatusChip>
      ) : (
        <QuoteShare
          booking={booking}
          canShare={canShare}
          organizationId={organizationId}
          quote={quote}
        />
      )}
    </div>
  );
}

/** Texted from Mela, or shared from the manager's own phone, which costs nothing (doc 22, rule 6). */
function QuoteShare({ organizationId, booking, quote, canShare }: QuoteBodyProps) {
  const t = useTranslations('bookings.quote');
  const language = languageOf(useLocale());
  const call = useVenueCall();
  const [isRecording, setRecording] = useState(false);
  const message = familyWords('quoteText', { family: booking.familyName, link: quote.link });
  const path = { orgId: organizationId, bookingId: booking.id };

  if (!canShare) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2">
      <Paragraph className="text-muted" size="xs">
        {quote.textedAt
          ? t('texted', { when: whenInNepal(quote.textedAt, language) })
          : t('notTexted')}
      </Paragraph>
      <div className="flex flex-wrap gap-2">
        <Button
          isDisabled={!booking.phone}
          size="sm"
          onPress={() =>
            void call(() => bookingQuotesControllerText({ client: browserApi, path })).then(
              (failure) => {
                if (failure) {
                  toast.danger(failure);
                } else {
                  toast.success(t('textedToast'));
                }
              },
            )
          }
        >
          <Smartphone aria-hidden />
          {t('text')}
        </Button>
        <a
          className={buttonVariants({ size: 'sm', variant: 'secondary' })}
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          rel="noreferrer"
          target="_blank"
        >
          {t('whatsapp')}
        </a>
        <a
          className={buttonVariants({ size: 'sm', variant: 'secondary' })}
          href={`viber://forward?text=${encodeURIComponent(message)}`}
        >
          {t('viber')}
        </a>
        <Button
          size="sm"
          variant="secondary"
          onPress={() =>
            void navigator.clipboard.writeText(quote.link).then(() => toast.success(t('copied')))
          }
        >
          <Copy aria-hidden />
          {t('copy')}
        </Button>
        <Button
          size="sm"
          variant="tertiary"
          onPress={() => {
            setRecording(true);
          }}
        >
          <CircleCheck aria-hidden />
          {t('inPerson')}
        </Button>
      </div>
      {isRecording && (
        <ConfirmDialog
          body={t('inPersonBody')}
          cancel={t('inPersonCancel')}
          confirm={t('inPersonConfirm')}
          status="accent"
          title={t('inPersonTitle', { family: booking.familyName })}
          onClose={() => {
            setRecording(false);
          }}
          onConfirm={async () => {
            const failure = await call(() =>
              bookingQuotesControllerAcceptInPerson({ client: browserApi, path }),
            );

            if (!failure) {
              toast.success(t('inPersonDone'));
            }

            return failure;
          }}
        />
      )}
    </div>
  );
}
