import { CardContent, CardHeader, CardRoot, CardTitle, Chip, Skeleton } from '@heroui/react';
import type { Readiness } from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';

const DISPLAY_TIME_ZONE = 'Europe/London';

function summarise(readiness: Readiness | null) {
  if (!readiness) {
    return { label: 'API unreachable', color: 'danger' } as const;
  }
  if (readiness.status === 'unavailable') {
    return { label: 'API unavailable', color: 'danger' } as const;
  }
  if (readiness.worker.status === 'stopped') {
    return { label: 'Worker stopped', color: 'warning' } as const;
  }

  return { label: 'All systems running', color: 'success' } as const;
}

export type StatusRowProps = { label: string; value: string };

function StatusRow({ label, value }: StatusRowProps) {
  return (
    <div className="flex items-baseline justify-between gap-6 py-2">
      <dt className="text-muted">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

export type SystemStatusProps = { readiness: Readiness | null };

export function SystemStatus({ readiness }: SystemStatusProps) {
  const { label, color } = summarise(readiness);

  return (
    <CardRoot aria-label="System status">
      <CardHeader className="flex-row items-center justify-between gap-4">
        <CardTitle>System status</CardTitle>
        <Chip color={color}>{label}</Chip>
      </CardHeader>

      {readiness && (
        <CardContent>
          <dl className="divide-y divide-separator text-sm">
            <StatusRow label="Database" value={readiness.checks.database} />
            <StatusRow label="Redis" value={readiness.checks.redis} />
            <StatusRow label="Worker" value={readiness.worker.status} />
            <StatusRow label="Release" value={readiness.version} />
            <StatusRow
              label="Checked"
              value={formatDateTime(readiness.checkedAt, { timeZone: DISPLAY_TIME_ZONE })}
            />
          </dl>
        </CardContent>
      )}
    </CardRoot>
  );
}

export function SystemStatusSkeleton() {
  return (
    <CardRoot aria-label="System status" aria-busy="true">
      <Skeleton className="h-16 rounded-lg" />
    </CardRoot>
  );
}
