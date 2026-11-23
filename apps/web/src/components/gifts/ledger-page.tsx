'use client';

import { ArrowDownToLine, CircleExclamation } from '@gravity-ui/icons';
import {
  Button,
  buttonVariants,
  Heading,
  Paragraph,
  SearchFieldClearButton,
  SearchFieldGroup,
  SearchFieldInput,
  SearchFieldRoot,
  SearchFieldSearchIcon,
} from '@heroui/react';
import { attempt, familyControllerView, giftsControllerRead } from '@mela/api-client';
import { isGiftTableOpen } from '@mela/buyer-core';
import {
  familyBookingSchema,
  giftLedgerSchema,
  type FamilyBooking,
  type GiftLedger,
} from '@mela/contracts';
import { EmptyState, Problem } from '@mela/ui';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useCallback, useMemo, useState } from 'react';

import { Link } from '../../i18n/navigation';
import { browserApi } from '../../lib/browser-api';
import { bsDay } from '../../lib/palace-dates';
import { FamilyGate } from '../family/family-gate';
import { FamilyLoading } from '../family/family-page';
import { familyHeaders } from '../family/family-session';
import { useFamilyData, type FamilyLoaded } from '../family/use-family-data';

import { EraseLedger } from './erase-ledger';
import { useWrittenAt } from './gift-words';
import { GivenGifts } from './given-gifts';
import { LedgerEntries } from './ledger-entries';
import { LedgerTotals } from './ledger-totals';
import { useLedgerActions } from './use-ledger-actions';

const SECTION = 'flex flex-col gap-3 rounded-2xl border border-separator p-4';
const UNAUTHORISED = 401;
const FORBIDDEN = 403;

type Loaded = { booking: FamilyBooking; ledger: GiftLedger };

/** Why the gate is up beyond having no proof, or why the ledger is shut. */
type Refusal = 'fresh' | 'notAllowed' | null;

type EntriesProps = { loaded: Loaded; actions: ReturnType<typeof useLedgerActions> };

/** Every household's gift, newest first, with a search by name. */
function EntriesSection({ loaded, actions }: EntriesProps) {
  const t = useTranslations('gifts.ledger');
  const { booking, ledger } = loaded;
  const [search, setSearch] = useState('');
  const shown = useMemo(() => {
    const wanted = search.trim().toLocaleLowerCase();

    return wanted === ''
      ? ledger.entries
      : ledger.entries.filter(({ giver }) => giver.toLocaleLowerCase().includes(wanted));
  }, [ledger.entries, search]);

  return (
    <section aria-labelledby="ledger-entries" className={SECTION}>
      <Heading className="text-lg font-semibold" id="ledger-entries" level={2}>
        {t('entries', { count: ledger.totals.gifts })}
      </Heading>
      {ledger.entries.length > 0 && (
        <SearchFieldRoot aria-label={t('search')} value={search} onChange={setSearch}>
          <SearchFieldGroup>
            <SearchFieldSearchIcon />
            <SearchFieldInput placeholder={t('search')} />
            <SearchFieldClearButton />
          </SearchFieldGroup>
        </SearchFieldRoot>
      )}
      {booking.access.role === 'HOST' && ledger.entries.length > 0 && (
        <Paragraph className="text-muted" size="sm">
          {t('earlierHint')}
        </Paragraph>
      )}
      {actions.problem && <Problem message={actions.problem} />}
      {ledger.entries.length === 0 ? (
        <Paragraph className="text-muted" size="sm">
          {t('none')}
        </Paragraph>
      ) : (
        <LedgerEntries
          currency={ledger.currency}
          entries={shown}
          onCorrect={actions.correct}
          onStrike={actions.strike}
        />
      )}
    </section>
  );
}

type LedgerViewProps = { loaded: Loaded; token: string; onChanged: () => void };

function LedgerView({ loaded, token, onChanged }: LedgerViewProps) {
  const t = useTranslations('gifts');
  const { booking, ledger } = loaded;
  const { language } = useWrittenAt();
  const actions = useLedgerActions({ booking, ledger, token, onChanged });
  const isHost = booking.access.role === 'HOST';
  const isOpen = isGiftTableOpen(booking.status);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <Paragraph className="text-muted" size="sm">
          {booking.venueName}
          {booking.date && ` · ${bsDay(booking.date, language)}`}
        </Paragraph>
        <Heading className="text-2xl font-bold" level={1}>
          {t('ledger.title', { family: booking.familyName })}
        </Heading>
        <Paragraph className="text-muted" size="sm">
          {t('ledger.private')}
        </Paragraph>
      </div>
      <LedgerTotals ledger={ledger} />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onPress={actions.download}>
          <ArrowDownToLine aria-hidden />
          {t('ledger.download')}
        </Button>
        {isOpen && (
          <Link
            className={buttonVariants({ size: 'sm', variant: 'tertiary' })}
            href={`/f/${booking.id}/table`}
          >
            {t('ledger.openTable')}
          </Link>
        )}
      </div>
      <EntriesSection actions={actions} loaded={loaded} />
      {isHost && ledger.given && (
        <GivenGifts
          bookingId={booking.id}
          currency={ledger.currency}
          given={ledger.given}
          token={token}
          onChanged={onChanged}
        />
      )}
      {isHost && (
        <EraseLedger
          bookingId={booking.id}
          token={token}
          onDownload={actions.download}
          onErased={onChanged}
        />
      )}
      <Link className="text-sm" href={`/f/${booking.id}`}>
        {t('backToBooking')}
      </Link>
    </div>
  );
}

/** The booking and its ledger together, and why not when the ledger is refused. */
function useLedger(bookingId: string) {
  const [refusal, setRefusal] = useState<Refusal>(null);
  const load = useCallback(
    async (token: string): Promise<FamilyLoaded<Loaded>> => {
      const headers = familyHeaders(token);
      const [booking, ledger] = await Promise.all([
        attempt(() => familyControllerView({ client: browserApi, path: { bookingId }, headers })),
        attempt(() => giftsControllerRead({ client: browserApi, path: { bookingId }, headers })),
      ]);

      if (!booking.ok) {
        return { state: booking.status === UNAUTHORISED ? 'gate' : 'missing' };
      }

      if (!ledger.ok) {
        const isStale = ledger.code === 'FAMILY_PROOF_NOT_FRESH';

        setRefusal(isStale ? 'fresh' : ledger.status === FORBIDDEN ? 'notAllowed' : null);

        if (ledger.status === null) {
          return { state: 'unreachable' };
        }

        return { state: ledger.status === UNAUTHORISED ? 'gate' : 'missing' };
      }

      setRefusal(null);

      return {
        state: 'ready',
        data: {
          booking: familyBookingSchema.parse(booking.data),
          ledger: giftLedgerSchema.parse(ledger.data),
        },
      };
    },
    [bookingId],
  );

  return { refusal, ...useFamilyData(load) };
}

/**
 * The sagun ledger (doc 22, P2d; moment 5), at `/ne/f/<booking>/gifts`: every household's gift,
 * the total with cash and QR side by side, and for the host, what each household gave before and
 * what the family gave them. For the host and delegates with `GIFTS`, on a code typed in the last
 * day (decision 955). The venue never sees it (rule 4).
 */
export function LedgerPage() {
  const t = useTranslations('gifts');
  const { bookingId } = useParams<{ bookingId: string }>();
  const { refusal, token, loaded, proved, reload } = useLedger(bookingId);

  switch (loaded.state) {
    case 'loading':
      return <FamilyLoading />;
    case 'gate':
      return (
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-1">
            <Heading className="text-2xl font-bold" level={1}>
              {t('ledger.gateTitle')}
            </Heading>
            <Paragraph className="text-muted">
              {refusal === 'fresh' ? t('ledger.freshIntro') : t('ledger.gateIntro')}
            </Paragraph>
          </div>
          <FamilyGate onProved={proved} />
        </div>
      );
    case 'unreachable':
      return (
        <EmptyState
          action={
            <Button variant="secondary" onPress={reload}>
              {t('ledger.retry')}
            </Button>
          }
          icon={CircleExclamation}
          title={t('ledger.unreachable')}
        />
      );
    case 'missing':
      return (
        <EmptyState
          action={
            <Link className="text-sm" href={`/f/${bookingId}`}>
              {t('backToBooking')}
            </Link>
          }
          icon={CircleExclamation}
          title={refusal === 'notAllowed' ? t('ledger.notAllowed') : t('table.missing')}
        >
          {refusal === 'notAllowed' ? t('ledger.notAllowedHint') : undefined}
        </EmptyState>
      );
    case 'ready':
      return <LedgerView loaded={loaded.data} token={token ?? ''} onChanged={reload} />;
  }
}
