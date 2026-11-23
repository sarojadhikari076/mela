'use client';

import { CircleExclamation } from '@gravity-ui/icons';
import { Heading, Paragraph, Skeleton } from '@heroui/react';
import type { OrderTickets } from '@mela/contracts';
import { eventStart } from '@mela/i18n';
import { arriveAfter, EventDateText } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

export type TicketCodeProps = { credential: string; name: string };

/** Dark on white whatever the theme, because scanners need the contrast. */
function TicketCode({ credential, name }: TicketCodeProps) {
  const t = useTranslations('tickets');
  const [svg, setSvg] = useState<string | null>(null);

  useEffect(() => {
    void QRCode.toString(credential, {
      type: 'svg',
      errorCorrectionLevel: 'M',
      margin: 2,
      color: { dark: '#000000', light: '#ffffff' },
    }).then(setSvg);
  }, [credential]);

  return svg ? (
    <div
      aria-label={t('qrFor', { name })}
      className="mx-auto w-full max-w-64 overflow-hidden rounded-lg bg-white"
      dangerouslySetInnerHTML={{ __html: svg }}
      role="img"
    />
  ) : (
    <Skeleton className="mx-auto aspect-square w-full max-w-64 rounded-lg" />
  );
}

export type TicketStubProps = {
  order: OrderTickets;
  ticket: OrderTickets['tickets'][number];
  position: number;
  total: number;
  /** One of several in a row a phone swipes through, so each takes most of its width. */
  isInRow?: boolean;
};

/** The signature motif from doc 04: a stub with notches, on issued tickets only. */
export function TicketStub({
  order: { eventName, startsAt, timezone: timeZone, venueName, city },
  ticket: { name, manualCode, credential, holderName },
  position,
  total,
  isInRow = false,
}: TicketStubProps) {
  const t = useTranslations('tickets');
  const language = useLocale();

  return (
    // Doc 04: on success the ticket prints. One at a time, in the order they were bought, which
    // is the one moment in the whole journey worth a long duration.
    <li
      className={`print-ticket break-inside-avoid ${isInRow ? 'max-sm:w-[85%] max-sm:shrink-0 max-sm:snap-center' : ''}`}
      style={arriveAfter((position - 1) * 140)}
    >
      <article
        aria-label={t('ticketOfLabel', { position, total, name })}
        className="ticket-stub flex flex-col rounded-xl border border-border bg-surface [--stub-at:9.5rem]"
      >
        <div className="flex h-[9.5rem] flex-col justify-between gap-2 p-5">
          <div className="flex items-start justify-between gap-4">
            <Paragraph size="xs" className="font-medium text-muted">
              {t('ticketOf', { position, total })}
            </Paragraph>
            <Paragraph size="xs" className="font-mono text-muted">
              {manualCode}
            </Paragraph>
          </div>
          <div className="flex min-w-0 flex-col gap-0.5">
            <Heading level={2} className="truncate text-lg font-semibold plain-heading">
              {eventName}
            </Heading>
            <Paragraph className="truncate font-medium">
              {name} · {holderName}
            </Paragraph>
            <Paragraph size="sm" className="truncate text-muted">
              <EventDateText date={eventStart(startsAt, { timeZone, language })} /> · {venueName},{' '}
              {city}
            </Paragraph>
          </div>
        </div>
        <div className="flex flex-col gap-3 border-t border-dashed border-border p-5">
          {credential ? (
            <TicketCode credential={credential} name={name} />
          ) : (
            <Paragraph className="flex items-center justify-center gap-2 py-8 font-medium text-danger">
              <CircleExclamation aria-hidden />
              {t('noLongerValid')}
            </Paragraph>
          )}
          <Paragraph size="sm" className="text-center text-muted">
            {t.rich('cantScan', {
              code: () => (
                <span className="font-mono font-medium text-foreground">{manualCode}</span>
              ),
            })}
          </Paragraph>
        </div>
      </article>
    </li>
  );
}
