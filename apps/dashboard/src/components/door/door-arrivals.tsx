'use client';

import { Label, Paragraph, ProgressBar } from '@heroui/react';
import type { CheckinStats, GateView } from '@mela/contracts';
import { formatCount } from '@mela/i18n';
import { useTranslations } from 'next-intl';

export type ArrivalsProps = { stats: CheckinStats; gates: GateView[] };

export function Arrivals({ stats, gates }: ArrivalsProps) {
  const t = useTranslations('door');

  return (
    <div className="flex flex-col gap-4">
      <ProgressBar
        aria-label={t('letInSoFar')}
        maxValue={Math.max(stats.total, 1)}
        value={stats.admitted}
      >
        <Label>{t('inOf', { admitted: stats.admitted, total: stats.total })}</Label>
        <ProgressBar.Output />
        <ProgressBar.Track>
          <ProgressBar.Fill />
        </ProgressBar.Track>
      </ProgressBar>
      {gates.length > 0 && (
        <dl className="grid gap-2 sm:grid-cols-2">
          {gates.map(({ id, name }) => (
            <div key={id} className="flex justify-between gap-4 text-sm">
              <dt className="text-muted">{name}</dt>
              <dd className="tabular-nums">
                {formatCount(stats.byGate.find(({ gateId }) => gateId === id)?.admitted ?? 0)}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {stats.conflicts > 0 && (
        <Paragraph size="sm" className="text-warning">
          {t('conflicts', { count: stats.conflicts })}
        </Paragraph>
      )}
    </div>
  );
}
