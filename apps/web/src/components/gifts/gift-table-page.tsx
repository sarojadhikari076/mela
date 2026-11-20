'use client';

import { ArrowLeft, CircleExclamation } from '@gravity-ui/icons';
import { Button, Heading, Paragraph } from '@heroui/react';
import { EmptyState } from '@mela/ui';
import { useParams, usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { Link } from '../../i18n/navigation';
import type { TableBook } from '../../lib/gift-table';
import { bsDay } from '../../lib/palace-dates';
import { FamilyGate } from '../family/family-gate';
import { FamilyLoading } from '../family/family-page';

import { registerFamilyWorker } from './family-worker';
import { GiftForm } from './gift-form';
import { useWrittenAt } from './gift-words';
import { TableEntryRow } from './table-entry';
import { SendingStatus, TableSignOut } from './table-status';
import { useGiftTable } from './use-gift-table';

const SECTION = 'flex flex-col gap-3 rounded-2xl border border-separator p-4';

type GiftTable = ReturnType<typeof useGiftTable>;

type WriteProps = {
  book: TableBook;
  table: GiftTable;
  changing: string | null;
  onDone: () => void;
};

/** A new gift, or the one being changed before it is sent. */
function WriteGift({ book, table, changing, onDone }: WriteProps) {
  const t = useTranslations('gifts.table');
  const [lastSaved, setLastSaved] = useState('');
  const being = book.entries.find(({ key }) => key === changing);

  return (
    <section aria-labelledby="gift-new" className={SECTION}>
      <Heading className="text-lg font-semibold" id="gift-new" level={2}>
        {being ? t('changeTitle', { giver: being.giver }) : t('newTitle')}
      </Heading>
      {being ? (
        <GiftForm
          key={being.key}
          initial={being}
          submitLabel={t('saveChange')}
          onCancel={onDone}
          onSubmit={async (fields) => {
            await table.change(being.key, fields);
            onDone();
          }}
        />
      ) : (
        <GiftForm
          submitLabel={t('save')}
          onSubmit={async (fields) => {
            await table.write(fields);
            setLastSaved(t('saved', { giver: fields.giver }));
          }}
        >
          {lastSaved && (
            <Paragraph className="text-muted" role="status" size="sm">
              {lastSaved}
            </Paragraph>
          )}
        </GiftForm>
      )}
    </section>
  );
}

type ReadyProps = { book: TableBook; table: GiftTable };

/** The table itself: how sending stands, the form, and what this phone has written. */
function ReadyTable({ book, table }: ReadyProps) {
  const t = useTranslations('gifts');
  const { language } = useWrittenAt();
  const [changing, setChanging] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <Paragraph className="text-muted" size="sm">
          {book.function.venueName}
          {book.function.date && ` · ${bsDay(book.function.date, language)}`}
        </Paragraph>
        <Heading className="text-2xl font-bold" level={1}>
          {t('table.title', { family: book.function.familyName })}
        </Heading>
        <SendingStatus sending={table.sending} waiting={table.waiting} />
        {table.sending.state === 'needsProof' && <FamilyGate onProved={table.proved} />}
      </div>
      <WriteGift
        book={book}
        changing={changing}
        table={table}
        onDone={() => {
          setChanging(null);
        }}
      />
      <section aria-labelledby="gift-written" className={SECTION}>
        <Heading className="text-lg font-semibold" id="gift-written" level={2}>
          {t('table.written', { count: book.entries.length })}
        </Heading>
        <Paragraph className="text-muted" size="sm">
          {t('table.writtenHint')}
        </Paragraph>
        {book.entries.length > 0 && (
          <ul className="flex flex-col divide-y divide-separator">
            {book.entries.map((entry) => (
              <TableEntryRow
                key={entry.key}
                entry={entry}
                onChange={() => {
                  setChanging(entry.key);
                }}
                onDrop={() => void table.drop(entry.key)}
                onStrike={() => void table.strike(entry.key)}
              />
            ))}
          </ul>
        )}
      </section>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link className="text-sm" href={`/f/${book.bookingId}`}>
          {t('backToBooking')}
        </Link>
        <TableSignOut waiting={table.waiting} onSignOut={table.signOut} />
      </div>
    </div>
  );
}

type ShutProps = { title: string; hint?: string; bookingId: string };

/** A table that can't open, with the way back to the booking. */
function Shut({ title, hint, bookingId }: ShutProps) {
  const t = useTranslations('gifts');

  return (
    <EmptyState
      action={
        <Link className="text-sm" href={`/f/${bookingId}`}>
          <ArrowLeft aria-hidden className="me-1 inline" />
          {t('backToBooking')}
        </Link>
      }
      icon={CircleExclamation}
      title={title}
    >
      {hint}
    </EmptyState>
  );
}

type GateProps = { onProved: (token: string) => void };

function TableGate({ onProved }: GateProps) {
  const t = useTranslations('gifts.table');

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Heading className="text-2xl font-bold" level={1}>
          {t('gateTitle')}
        </Heading>
        <Paragraph className="text-muted">{t('gateIntro')}</Paragraph>
      </div>
      <FamilyGate onProved={onProved} />
    </div>
  );
}

/**
 * The gift table (doc 22, P2d), at `/ne/f/<booking>/table`: where whoever the host trusts writes
 * each household's gift as it is handed over, cash and QR side by side, on their own phone. It
 * keeps working with no signal and sends when signal returns; the venue never sees it (rule 4).
 */
export function GiftTablePage() {
  const t = useTranslations('gifts.table');
  const { bookingId } = useParams<{ bookingId: string }>();
  const pathname = usePathname();
  const table = useGiftTable(bookingId);
  const { opening, book } = table;

  useEffect(() => {
    registerFamilyWorker(pathname);
  }, [pathname]);

  switch (opening.state) {
    case 'loading':
      return <FamilyLoading />;
    case 'gate':
      return <TableGate onProved={table.proved} />;
    case 'missing':
      return <Shut bookingId={bookingId} title={t('missing')} />;
    case 'notAllowed':
      return <Shut bookingId={bookingId} hint={t('notAllowedHint')} title={t('notAllowed')} />;
    case 'closed':
      return <Shut bookingId={bookingId} title={t('closed')} />;
    case 'unreachable':
      return <Shut bookingId={bookingId} hint={t('unreachableHint')} title={t('unreachable')} />;
    case 'otherWriter':
      return (
        <EmptyState
          action={
            <Button variant="danger" onPress={() => void table.signOut()}>
              {t('signOutYes')}
            </Button>
          }
          icon={CircleExclamation}
          title={t('otherWriter', { count: opening.waiting })}
        >
          {t('otherWriterHint')}
        </EmptyState>
      );
    case 'ready':
      return book ? <ReadyTable book={book} table={table} /> : null;
  }
}
