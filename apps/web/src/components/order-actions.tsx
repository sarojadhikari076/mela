'use client';

import { ArrowDownToLine, Calendar, MapPin, Printer } from '@gravity-ui/icons';
import { Button, buttonVariants, Spinner } from '@heroui/react';
import { attempt, orderTicketsControllerPdf } from '@mela/api-client';
import { googleCalendarUrl, toIcs } from '@mela/contracts';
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

/**
 * The token stays in the fragment and a header, so it never reaches a URL a server logs.
 *
 * Null when it worked, or what went wrong, as the dashboard's `downloadCsv` does: a swallowed
 * failure would leave the button looking as though it had saved the file.
 */
type DownloadWords = { unreachable: string; failed: string };

async function downloadPdf(code: string, words: DownloadWords): Promise<string | null> {
  const result = await attempt(
    () =>
      orderTicketsControllerPdf({
        client: browserApi,
        path: { code },
        headers: { 'x-order-token': window.location.hash.slice(1) },
        parseAs: 'blob',
      }),
    words.unreachable,
  );

  if (!result.ok) {
    return result.message;
  }

  if (!(result.data instanceof Blob)) {
    return words.failed;
  }

  saveBlob(`tickets-${code}.pdf`, result.data);

  return null;
}

export type OrderActionsProps = { order: OrderTickets };

export function OrderActions({ order }: OrderActionsProps) {
  const t = useTranslations('tickets');
  const [isSaving, setIsSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const calendar = calendarEventOf(
    order,
    window.location.origin,
    t('calendarNote', { code: order.code }),
  );
  const place = [order.venueName, order.venueAddress, order.city].join(', ');
  const ics = `data:text/calendar;charset=utf-8,${encodeURIComponent(toIcs(calendar))}`;
  const secondary = buttonVariants({ size: 'sm', variant: 'secondary' });

  // `isPending` is what stops a second press while the first is still being made.
  async function save() {
    setFailure(null);
    setIsSaving(true);
    setFailure(
      await downloadPdf(order.code, { unreachable: t('unreachable'), failed: t('downloadFailed') }),
    );
    setIsSaving(false);
  }

  return (
    <div className="flex flex-col gap-2 print:hidden">
      <div className="flex flex-wrap gap-2">
        <a
          className={secondary}
          href={googleCalendarUrl(calendar)}
          rel="noreferrer"
          target="_blank"
        >
          <Calendar aria-hidden />
          {t('googleCalendar')}
        </a>
        <a className={secondary} download={`${order.code}.ics`} href={ics}>
          <ArrowDownToLine aria-hidden />
          {t('appleOutlook')}
        </a>
        <a
          className={secondary}
          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`}
          rel="noreferrer"
          target="_blank"
        >
          <MapPin aria-hidden />
          {t('directions')}
        </a>
        {order.tickets.some(({ status }) => status === 'VALID') && (
          <Button isPending={isSaving} size="sm" variant="secondary" onPress={() => void save()}>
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
        <Button
          size="sm"
          variant="secondary"
          onPress={() => {
            window.print();
          }}
        >
          <Printer aria-hidden />
          {t('print')}
        </Button>
      </div>
      {failure && <Problem message={failure} />}
      <ShareTickets eventName={order.eventName} />
    </div>
  );
}
