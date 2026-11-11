'use client';

import { Button, Heading, Label, Paragraph, ProgressBar } from '@heroui/react';
import type { CheckinStats } from '@mela/contracts';
import { formatDateTime, formatTime } from '@mela/i18n';

import { arrivals, type DoorState } from '../lib/door-state';

const OUTCOME_NOTES: Record<string, string> = {
  ALREADY_ADMITTED: 'was already in',
  VOID: 'had been cancelled',
  WRONG_GATE: 'was at the wrong gate',
  NOT_VALID: 'wasn’t valid',
  EVENT_CANCELLED: 'was for a cancelled event',
};

const count = (value: number) => value.toLocaleString('en-GB');

export type StatsPanelProps = {
  state: DoorState;
  serverStats: CheckinStats | null;
  timeZone: string;
  lastSyncAt: string | null;
  onDismissConflicts: () => void;
};

/**
 * Who's in. The server's figure counts every door, and is only as fresh as the last sync. With no
 * signal, this phone's own count stands in.
 */
export function StatsPanel({
  state,
  serverStats,
  timeZone,
  lastSyncAt,
  onDismissConflicts,
}: StatsPanelProps) {
  const local = arrivals(state);
  const admitted = Math.max(serverStats?.admitted ?? 0, local.admitted);
  const total = serverStats?.total ?? local.total;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4">
      <section className="flex flex-col gap-3">
        <ProgressBar aria-label="Let in so far" maxValue={Math.max(total, 1)} value={admitted}>
          <Label className="text-lg font-semibold">
            {count(admitted)} of {count(total)} in
          </Label>
          <ProgressBar.Output />
          <ProgressBar.Track>
            <ProgressBar.Fill />
          </ProgressBar.Track>
        </ProgressBar>
        <Paragraph size="sm" className="text-muted">
          {lastSyncAt
            ? `Every door, as of ${formatTime(lastSyncAt, { timeZone })}.`
            : 'From this phone only, until it has signal.'}
        </Paragraph>
      </section>

      {serverStats && serverStats.byGate.length > 0 && (
        <section className="flex flex-col gap-2">
          <Heading level={2} className="font-semibold">
            By gate
          </Heading>
          <dl className="flex flex-col gap-1">
            {serverStats.byGate.map(({ gateId, name, admitted: atGate }) => (
              <div key={gateId ?? 'none'} className="flex justify-between">
                <dt className="text-muted">{name}</dt>
                <dd className="tabular-nums">{count(atGate)}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <section className="flex flex-col gap-1">
        <Heading level={2} className="font-semibold">
          This phone
        </Heading>
        <Paragraph className="text-muted">
          {state.queue.length === 0
            ? 'Everything scanned here has reached the server.'
            : `${count(state.queue.length)} ${state.queue.length === 1 ? 'scan is' : 'scans are'} waiting for signal.`}
        </Paragraph>
      </section>

      {state.conflicts.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <Heading level={2} className="font-semibold text-warning">
              Check these
            </Heading>
            <Button size="sm" variant="ghost" onPress={onDismissConflicts}>
              Clear
            </Button>
          </div>
          <Paragraph size="sm" className="text-muted">
            These were let in with no signal, and the server has since said they shouldn’t have
            been.
          </Paragraph>
          <ul className="flex flex-col gap-2">
            {state.conflicts.map((conflict) => (
              <li
                key={conflict.clientId}
                className="rounded-xl bg-warning-soft p-3 text-sm text-warning-soft-foreground"
              >
                <span className="block font-semibold">{conflict.holderName}</span>
                <span className="block">
                  {conflict.ticketName}, let in here at{' '}
                  {formatTime(conflict.scannedAt, { timeZone })},{' '}
                  {OUTCOME_NOTES[conflict.outcome] ?? 'was refused'}
                  {conflict.firstAdmission &&
                    ` (first in ${formatDateTime(conflict.firstAdmission.at, { timeZone })} by ${conflict.firstAdmission.byName}${conflict.firstAdmission.gateName ? ` at ${conflict.firstAdmission.gateName}` : ''})`}
                  .
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
