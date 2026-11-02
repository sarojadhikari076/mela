'use client';

import { Button, Input, Label, Spinner, TextField } from '@heroui/react';
import {
  attempt,
  checkinControllerScan,
  checkinControllerSearch,
  checkinControllerUndo,
} from '@ticketpulse/api-client';
import {
  checkinSearchSchema,
  scanResultSchema,
  type CheckinSearch,
  type ScanResult,
} from '@ticketpulse/contracts';
import { formatTime } from '@ticketpulse/i18n';
import { useEffect, useState } from 'react';

import { browserApi } from '../../lib/browser-api';

const SEARCH_DELAY_MS = 250;
const MIN_SEARCH_LENGTH = 2;

type Guest = CheckinSearch['items'][number];

function GuestRow({
  guest,
  timeZone,
  isBusy,
  onAdmit,
  onUndo,
}: {
  guest: Guest;
  timeZone: string;
  isBusy: boolean;
  onAdmit: () => void;
  onUndo: () => void;
}) {
  const { holderName, buyerName, ticketName, manualCode, orderCode, status, admission } = guest;

  return (
    <li className="flex items-center justify-between gap-3 rounded-xl bg-neutral-900 p-4">
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-lg font-semibold">{holderName}</span>
        <span className="truncate text-sm text-neutral-300">
          {ticketName}
          {guest.choices.length > 0 && `, ${guest.choices.join(', ')}`}
        </span>
        <span className="font-mono text-xs text-neutral-300">
          {manualCode} · {orderCode}
        </span>
        {holderName !== buyerName && (
          <span className="truncate text-xs text-neutral-300">Booked by {buyerName}</span>
        )}
        {admission && (
          <span className="text-sm font-medium text-amber-300">
            In at {formatTime(admission.at, { timeZone })}, by {admission.byName}
          </span>
        )}
      </span>
      {status !== 'VALID' ? (
        <span className="shrink-0 font-semibold text-red-300">Cancelled</span>
      ) : admission ? (
        <Button isDisabled={isBusy} size="lg" variant="secondary" onPress={onUndo}>
          Undo
        </Button>
      ) : (
        <Button isDisabled={isBusy} size="lg" onPress={onAdmit}>
          Let in
        </Button>
      )}
    </li>
  );
}

/** For a broken screen, a dead phone or a printed list. It only finds this event's tickets. */
export function GuestSearch({
  organizationId,
  eventId,
  timeZone,
  onResult,
  onUndone,
}: {
  organizationId: string;
  eventId: string;
  timeZone: string;
  onResult: (result: ScanResult) => void;
  onUndone: () => void;
}) {
  const [query, setQuery] = useState('');
  const [guests, setGuests] = useState<Guest[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const q = query.trim();
  const path = { orgId: organizationId, eventId };

  useEffect(() => {
    if (q.length < MIN_SEARCH_LENGTH) {
      return;
    }

    let isCurrent = true;
    const timer = setTimeout(() => {
      void attempt(() =>
        checkinControllerSearch({
          client: browserApi,
          path: { orgId: organizationId, eventId },
          query: { q },
        }),
      ).then((result) => {
        if (!isCurrent) {
          return;
        }

        if (result.ok) {
          setProblem(null);
          setGuests(checkinSearchSchema.parse(result.data).items);
        } else {
          setProblem(result.message);
        }
      });
    }, SEARCH_DELAY_MS);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [q, organizationId, eventId, revision]);

  async function admit({ id }: Guest) {
    setIsBusy(true);

    const result = await attempt(() =>
      checkinControllerScan({ client: browserApi, path, body: { ticketId: id } }),
    );

    setIsBusy(false);

    if (result.ok) {
      onResult(scanResultSchema.parse(result.data));
      setRevision((value) => value + 1);
    } else {
      setProblem(result.message);
    }
  }

  async function undo({ id }: Guest) {
    setIsBusy(true);

    const result = await attempt(() =>
      checkinControllerUndo({ client: browserApi, path: { ...path, ticketId: id } }),
    );

    setIsBusy(false);

    if (result.ok) {
      onUndone();
      setRevision((value) => value + 1);
    } else {
      setProblem(result.message);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
      <TextField fullWidth value={query} onChange={setQuery}>
        <Label>Name, door code, order code or email</Label>
        <Input autoComplete="off" />
      </TextField>
      {problem && <p role="alert">{problem}</p>}
      {q.length < MIN_SEARCH_LENGTH ? null : guests === null ? (
        <Spinner aria-label="Searching" />
      ) : guests.length === 0 ? (
        <p className="text-neutral-300">Nobody matches that on this event.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {guests.map((guest) => (
            <GuestRow
              key={guest.id}
              guest={guest}
              isBusy={isBusy}
              timeZone={timeZone}
              onAdmit={() => void admit(guest)}
              onUndo={() => void undo(guest)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
