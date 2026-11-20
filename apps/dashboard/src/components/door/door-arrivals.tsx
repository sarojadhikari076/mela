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
        value={stats.arrived}
      >
        {/* People, not tickets: a household's pass counts those it let in (decision 930). */}
        <Label>{t('inOf', { admitted: stats.arrived, total: stats.total })}</Label>
        <ProgressBar.Output />
        <ProgressBar.Track>
          <ProgressBar.Fill />
        </ProgressBar.Track>
      </ProgressBar>
      {gates.length > 0 && (
        <dl className="flex flex-col divide-y divide-separator">
          {gates.map(({ id, name }) => {
            const admitted = stats.byGate.find(({ gateId }) => gateId === id)?.admitted ?? 0;

            return (
              <div key={id} className="flex items-center gap-3 py-2 text-sm first:pt-0 last:pb-0">
                <dt className="min-w-0 flex-1 truncate">{name}</dt>
                <dd className="flex shrink-0 items-center gap-3">
                  <span className="tabular-nums">{formatCount(admitted)}</span>
                  <span
                    aria-hidden
                    className="block h-1.5 w-16 overflow-hidden rounded-sm bg-default"
                  >
                    <span
                      className="block h-full bg-accent"
                      style={{
                        width: `${String((admitted / Math.max(stats.admitted, 1)) * 100)}%`,
                      }}
                    />
                  </span>
                </dd>
              </div>
            );
          })}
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
