import {
  CircleCheck,
  CircleXmark,
  HeartPulse,
  Layers,
  TriangleExclamation,
} from '@gravity-ui/icons';
import { Chip, Paragraph } from '@heroui/react';
import type { PlatformSystem } from '@mela/contracts';
import { HOME_TIME_ZONE, formatCount, formatDateTime } from '@mela/i18n';
import type { Metadata } from 'next';

import { QueueTable } from '../../../../components/platform/queue-table';
import { describeBytes, describeDuration } from '../../../../lib/labels/platform-labels';
import { getPlatformSystem } from '../../../../lib/server/platform';
import { getCurrentUser } from '../../../../lib/server/session';
import { Kpi, KpiGroup } from '../../../../shared/charts/kpi';
import { Panel } from '../../../../shared/panel';
import { PageHeader } from '../../../../shared/shell/page-header';
import { UrlTabs } from '../../../../shared/url-tabs';

export const metadata: Metadata = { title: 'System · Platform · Mela' };

const LONDON = { timeZone: HOME_TIME_ZONE };
const TAB_ICON = 'size-4';

export type StatusProps = { isUp: boolean; up: string; down: string };

function Status({ isUp, up, down }: StatusProps) {
  return (
    <span className="flex items-center gap-1.5">
      {isUp ? (
        <CircleCheck aria-hidden className="size-4 text-success" />
      ) : (
        <CircleXmark aria-hidden className="size-4 text-danger" />
      )}
      {isUp ? up : down}
    </span>
  );
}

type ConfigurationRow = { label: string; value: string; valueClass?: string };

/**
 * The deployment's own facts, as a list rather than six hand-written cells.
 *
 * **`min-w-0` on the cell and `break-all` on the release are both load-bearing.** A grid item's
 * minimum width is its content's, so a 40-character commit SHA -- which has nowhere to break --
 * would make its cell wider than its column and draw over "Production" in the cell beside it.
 * The release is an identifier like the migration name under Services, so it wraps the same way.
 */
function configuration(environment: PlatformSystem['environment']): ConfigurationRow[] {
  return [
    { label: 'Release', value: environment.release, valueClass: 'font-mono text-xs break-all' },
    { label: 'Environment', value: environment.nodeEnv },
    { label: 'Node.js', value: environment.nodeVersion },
    { label: 'Up for', value: describeDuration(environment.uptimeSeconds) },
    {
      label: 'Stripe',
      value: environment.stripe === 'off' ? 'Not set up' : `${environment.stripe} mode`,
    },
    {
      label: 'Email',
      value: environment.email === 'mailpit' ? 'Mailpit, on this machine' : 'Resend',
    },
  ];
}

export type OnOffProps = { isOn: boolean };

function OnOff({ isOn }: OnOffProps) {
  return (
    <Chip color={isOn ? 'success' : 'default'} size="sm" variant="soft">
      {isOn ? 'On' : 'Off'}
    </Chip>
  );
}

/** For whoever is on call: is it up, how is it set, and is any background work stuck? */
export default async function PlatformSystemPage() {
  const [system, user] = await Promise.all([getPlatformSystem(), getCurrentUser()]);
  const { readiness, environment, database, outbox, queues, recentFailures } = system;
  const isAdmin = user?.platformRole === 'ADMIN';
  const failed = queues.reduce((sum, queue) => sum + queue.failed, 0);

  const tabs = [
    {
      id: 'health',
      label: 'Health',
      icon: <HeartPulse aria-hidden className={TAB_ICON} />,
      content: (
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Services">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <div className="flex flex-col gap-0.5">
                <dt className="text-muted">Database</dt>
                <dd>
                  <Status down="Down" isUp={readiness.checks.database === 'up'} up="Up" />
                </dd>
                <dd className="text-xs text-muted">
                  {describeBytes(database.sizeBytes)}, {formatCount(database.migrations)} migrations
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-muted">Redis</dt>
                <dd>
                  <Status down="Down" isUp={readiness.checks.redis === 'up'} up="Up" />
                </dd>
              </div>
              <div className="col-span-2 flex flex-col gap-0.5">
                <dt className="text-muted">Latest migration</dt>
                <dd className="font-mono text-xs break-all">
                  {database.latestMigration ?? 'None'}
                </dd>
              </div>
            </dl>
          </Panel>

          <Panel title="Configuration">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              {configuration(environment).map(({ label, value, valueClass = '' }) => (
                <div key={label} className="flex min-w-0 flex-col gap-0.5">
                  <dt className="text-muted">{label}</dt>
                  <dd className={valueClass}>{value}</dd>
                </div>
              ))}
              {(
                [
                  ['Two-step required', environment.twoFactorRequired],
                  ['Rate limits', environment.rateLimits],
                  ['Google sign-in', environment.googleSignIn],
                  ['Apple sign-in', environment.appleSignIn],
                ] as const
              ).map(([label, isOn]) => (
                <div key={label} className="flex flex-col items-start gap-0.5">
                  <dt className="text-muted">{label}</dt>
                  <dd>
                    <OnOff isOn={isOn} />
                  </dd>
                </div>
              ))}
            </dl>
          </Panel>
        </div>
      ),
    },
    {
      id: 'queues',
      label: 'Queues',
      icon: <Layers aria-hidden className={TAB_ICON} />,
      content: (
        <Panel
          description="Every BullMQ queue the API and worker use, found in Redis"
          title="Background queues"
        >
          <QueueTable isAdmin={isAdmin} queues={queues} />
        </Panel>
      ),
    },
    {
      id: 'failures',
      label: `Failures (${formatCount(recentFailures.length)})`,
      icon: <TriangleExclamation aria-hidden className={TAB_ICON} />,
      content: (
        <Panel description="Keys are removed from each reason" title="Recent failures">
          {recentFailures.length === 0 ? (
            <Paragraph size="sm" className="text-muted">
              No failed jobs.
            </Paragraph>
          ) : (
            <ul className="flex flex-col divide-y divide-separator">
              {recentFailures.map((failure) => (
                <li
                  key={`${failure.queue}-${failure.id}`}
                  className="flex flex-col gap-1 py-2.5 text-sm"
                >
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-mono">{failure.queue}</span>
                    <span className="text-muted">{failure.name}</span>
                    <span className="text-xs text-muted">
                      {failure.attempts} {failure.attempts === 1 ? 'try' : 'tries'}
                      {failure.failedAt && `, ${formatDateTime(failure.failedAt, LONDON)}`}
                    </span>
                  </span>
                  <pre className="overflow-x-auto rounded-md bg-default p-2 font-mono text-xs whitespace-pre-wrap">
                    {failure.reason}
                  </pre>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        description="Health, configuration and background work. No secret is ever shown here."
        title="System"
      />

      <KpiGroup columns={4}>
        <Kpi
          detail={`Checked ${formatDateTime(readiness.checkedAt, LONDON)}`}
          label="API"
          value={readiness.status === 'ready' ? 'Ready' : 'Unavailable'}
        />
        <Kpi
          detail={
            readiness.worker.lastHeartbeatAt
              ? `Last beat ${formatDateTime(readiness.worker.lastHeartbeatAt, LONDON)}`
              : 'No heartbeat'
          }
          label="Worker"
          value={readiness.worker.status === 'running' ? 'Running' : 'Stopped'}
        />
        <Kpi
          detail={
            outbox.oldestPendingAt
              ? `Oldest from ${formatDateTime(outbox.oldestPendingAt, LONDON)}`
              : 'Nothing waiting'
          }
          label="Outbox"
          value={formatCount(outbox.pending)}
        />
        <Kpi detail="Across every queue" label="Failed jobs" value={formatCount(failed)} />
      </KpiGroup>

      <UrlTabs fallback="health" label="System" tabs={tabs} />
    </div>
  );
}
