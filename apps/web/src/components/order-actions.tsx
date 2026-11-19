'use client';

import { ArrowDownToLine, Calendar, ChevronDown, MapPin } from '@gravity-ui/icons';
import {
  Button,
  buttonVariants,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  Label,
  Paragraph,
  Spinner,
} from '@heroui/react';
import { attempt, orderInvoiceControllerPdf, orderTicketsControllerPdf } from '@mela/api-client';
import { googleCalendarUrl, languageOf, toIcs } from '@mela/contracts';
import type { CalendarEvent, OrderTickets } from '@mela/contracts';
import { Problem, saveBlob } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../lib/browser-api';

import { ShareTickets } from './share-tickets';

/**
 * Never this page's own address: its fragment is the credential that opens the tickets, and a
 * calendar entry is sent to Google in a query string, synced and shared. The entry points at
 * where a buyer proves their email instead, as the confirmation email's does.
 */
function calendarEventOf(order: OrderTickets, origin: string, note: string): CalendarEvent {
  return {
    id: order.code,
    title: order.eventName,
    startsAt: order.startsAt,
    endsAt: order.endsAt,
    location: [order.venueName, order.venueAddress, order.city].join(', '),
    description: note,
    url: `${origin}/find-tickets`,
  };
}

/** The tickets, or the invoice (decision 468): each a PDF the order's token opens. */
type PdfRequest = (code: string, token: string) => ReturnType<typeof orderTicketsControllerPdf>;

const TICKETS: PdfRequest = (code, token) =>
  orderTicketsControllerPdf({
    client: browserApi,
    path: { code },
    headers: { 'x-order-token': token },
    parseAs: 'blob',
  });

/**
 * Saves one of the order's PDFs, with the token from the fragment and a header, so it never
 * reaches a URL a server logs. Says what went wrong rather than swallowing it, as the dashboard's
 * `downloadCsv` does: a swallowed failure would leave the button looking as though it had worked.
 */
export function useOrderPdf(code: string) {
  const t = useTranslations('tickets');
  const [isSaving, setIsSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  async function save(fileName: string, request: PdfRequest) {
    setFailure(null);
    setIsSaving(true);

    const result = await attempt(
      () => request(code, window.location.hash.slice(1)),
      t('unreachable'),
    );

    if (!result.ok) {
      setFailure(result.message);
    } else if (result.data instanceof Blob) {
      saveBlob(fileName, result.data);
    } else {
      setFailure(t('downloadFailed'));
    }

    setIsSaving(false);
  }

  return { isSaving, failure, save };
}

/** The invoice, in the page's language, for the order section's own button. */
export function invoiceRequest(language: string): PdfRequest {
  return (code, token) =>
    orderInvoiceControllerPdf({
      client: browserApi,
      path: { code },
      headers: { 'x-order-token': token },
      query: { language: languageOf(language) },
      parseAs: 'blob',
    });
}

type CalendarMenuProps = { calendar: CalendarEvent; fileName: string };

/** One button for both calendars: two beside three others ran to three lines on a phone. */
function CalendarMenu({ calendar, fileName }: CalendarMenuProps) {
  const t = useTranslations('tickets');

  return (
    <DropdownRoot>
      <Button className="w-full" size="sm" variant="tertiary">
        <Calendar aria-hidden />
        {t('addToCalendar')}
        <ChevronDown aria-hidden />
      </Button>
      <DropdownPopover placement="bottom start">
        <DropdownMenu
          aria-label={t('addToCalendar')}
          onAction={(key) => {
            if (key === 'google') {
              window.open(googleCalendarUrl(calendar), '_blank', 'noopener');
            } else {
              saveBlob(
                fileName,
                new Blob([toIcs(calendar)], { type: 'text/calendar;charset=utf-8' }),
              );
            }
          }}
        >
          <DropdownItem id="google" textValue={t('googleCalendar')}>
            <Label>{t('googleCalendar')}</Label>
          </DropdownItem>
          <DropdownItem id="ics" textValue={t('appleOutlook')}>
            <Label>{t('appleOutlook')}</Label>
          </DropdownItem>
        </DropdownMenu>
      </DropdownPopover>
    </DropdownRoot>
  );
}

export type OrderActionsProps = { order: OrderTickets };

/**
 * The four things a buyer does with their tickets, under them (spec 4.2, decision 867): put it in a
 * calendar, find the way, send it on, keep a PDF. Two by two at every width, since the column is
 * never wide enough for four, so no button wraps alone onto a line of its own. Neutral, because
 * four red labels read as four primary actions.
 */
export function OrderActions({ order }: OrderActionsProps) {
  const t = useTranslations('tickets');
  const { isSaving, failure, save } = useOrderPdf(order.code);
  const calendar = calendarEventOf(
    order,
    window.location.origin,
    t('calendarNote', { code: order.code }),
  );
  const place = [order.venueName, order.venueAddress, order.city].join(', ');
  const hasValidTicket = order.tickets.some(({ status }) => status === 'VALID');
  const action = buttonVariants({ size: 'sm', variant: 'tertiary', className: 'w-full' });

  return (
    <div className="flex flex-col gap-2 print:hidden">
      <div className="grid grid-cols-2 gap-2">
        <CalendarMenu calendar={calendar} fileName={`${order.code}.ics`} />
        <a
          className={action}
          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`}
          rel="noreferrer"
          target="_blank"
        >
          <MapPin aria-hidden />
          {t('directions')}
        </a>
        <ShareTickets eventName={order.eventName} />
        {hasValidTicket && (
          <Button
            className="w-full"
            isPending={isSaving}
            size="sm"
            variant="tertiary"
            onPress={() => void save(`tickets-${order.code}.pdf`, TICKETS)}
          >
            {({ isPending }) => (
              <>
                {isPending ? (
                  <Spinner color="current" size="sm" />
                ) : (
                  <ArrowDownToLine aria-hidden />
                )}
                {t('downloadPdf')}
              </>
            )}
          </Button>
        )}
      </div>
      {failure && <Problem message={failure} />}
      <Paragraph size="xs" className="text-muted">
        {t('share.warning')}
      </Paragraph>
    </div>
  );
}
