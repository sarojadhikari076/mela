'use client';

import { Button, Heading, Label, Paragraph, ProgressBar } from '@heroui/react';
import type { CheckinStats } from '@mela/contracts';
import { languageOf } from '@mela/contracts';
import { formatDateTimeIn, formatTimeIn } from '@mela/i18n';
import { useLocale, useTranslations } from 'use-intl';

import { arrivals, type DoorState } from '../lib/door-state';

/** The outcomes `notes` has words for. A refusal for any other reason says only that it was one. */
const NOTED = ['ALREADY_ADMITTED', 'VOID', 'WRONG_GATE', 'NOT_VALID', 'EVENT_CANCELLED'] as const;

const isNoted = (outcome: string): outcome is (typeof NOTED)[number] =>
  NOTED.some((noted) => noted === outcome);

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
  const t = useTranslations('stats');
  const language = useLocale();
  const at = (value: string) => formatTimeIn(value, { timeZone, language: languageOf(language) });
  const atDay = (value: string) =>
    formatDateTimeIn(value, { timeZone, language: languageOf(language) });
  const noteFor = (outcome: string) =>
    isNoted(outcome) ? t(`notes.${outcome}`) : t('notes.other');
  const conflictLine = ({
    ticketName,
    scannedAt,
    outcome,
    firstAdmission,
  }: DoorState['conflicts'][number]) => {
    const line = { ticket: ticketName, time: at(scannedAt), note: noteFor(outcome) };

    if (!firstAdmission) {
      return t('conflict', line);
    }

    const first = { ...line, first: atDay(firstAdmission.at), name: firstAdmission.byName };

    return firstAdmission.gateName
      ? t('conflictFirstAt', { ...first, gate: firstAdmission.gateName })
      : t('conflictFirst', first);
  };
  const local = arrivals(state);
  // People, not tickets: a household's pass counts those it let in (decision 930).
  const admitted = Math.max(serverStats?.arrived ?? 0, local.admitted);
  const total = serverStats?.total ?? local.total;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4">
      <section className="flex flex-col gap-3">
        <ProgressBar aria-label={t('progress')} maxValue={Math.max(total, 1)} value={admitted}>
          <Label className="text-lg font-semibold">{t('inCount', { admitted, total })}</Label>
          <ProgressBar.Output />
          <ProgressBar.Track>
            <ProgressBar.Fill />
          </ProgressBar.Track>
        </ProgressBar>
        <Paragraph size="sm" className="text-muted">
          {lastSyncAt ? t('everyDoor', { time: at(lastSyncAt) }) : t('phoneOnly')}
        </Paragraph>
      </section>

      {serverStats && serverStats.byGate.length > 0 && (
        <section className="flex flex-col gap-2">
          <Heading level={2} className="font-semibold">
            {t('byGate')}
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
          {t('thisPhone')}
        </Heading>
        <Paragraph className="text-muted">
          {state.queue.length === 0 ? t('allSent') : t('waiting', { count: state.queue.length })}
        </Paragraph>
      </section>

      {state.conflicts.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <Heading level={2} className="font-semibold text-warning">
              {t('checkThese')}
            </Heading>
            <Button size="sm" variant="ghost" onPress={onDismissConflicts}>
              {t('clear')}
            </Button>
          </div>
          <Paragraph size="sm" className="text-muted">
            {t('conflictLead')}
          </Paragraph>
          <ul className="flex flex-col gap-2">
            {state.conflicts.map((conflict) => (
              <li
                key={conflict.clientId}
                className="rounded-xl bg-warning-soft p-3 text-sm text-warning-soft-foreground"
              >
                <span className="block font-semibold">{conflict.holderName}</span>
                <span className="block">{conflictLine(conflict)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
