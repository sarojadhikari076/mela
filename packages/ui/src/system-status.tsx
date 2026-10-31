import { Chip } from '@heroui/react';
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

function StatusRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-6 py-2">
      <dt className="text-muted">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

export function SystemStatus({ readiness }: { readiness: Readiness | null }) {
  const { label, color } = summarise(readiness);

  return (
    <section
      aria-label="System status"
      className="rounded-(--radius) border border-border bg-surface p-5 text-sm"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-medium">System status</h2>
        <Chip color={color}>{label}</Chip>
      </div>

      {readiness && (
        <dl className="mt-3 divide-y divide-separator">
          <StatusRow label="Database" value={readiness.checks.database} />
          <StatusRow label="Redis" value={readiness.checks.redis} />
          <StatusRow label="Worker" value={readiness.worker.status} />
          <StatusRow label="Release" value={readiness.version} />
          <StatusRow
            label="Checked"
            value={formatDateTime(readiness.checkedAt, { timeZone: DISPLAY_TIME_ZONE })}
          />
        </dl>
      )}
    </section>
  );
}

export function SystemStatusSkeleton() {
  return (
    <section
      aria-label="System status"
      aria-busy="true"
      className="h-24 animate-pulse rounded-(--radius) border border-border bg-surface"
    />
  );
}
