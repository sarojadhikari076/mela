import { CircleCheck, CircleXmark } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';
import { formatCount, formatDateTime } from '@ticketpulse/i18n';
import type { Metadata } from 'next';

import { Kpi, KpiGroup } from '../../../../components/charts/kpi';
import { Panel } from '../../../../components/panel';
import { RetryQueueButton } from '../../../../components/platform/platform-actions';
import { PageHeader } from '../../../../components/shell/page-header';
import { getPlatformSystem } from '../../../../lib/platform';
import { describeBytes, describeDuration } from '../../../../lib/platform-labels';
import { getCurrentUser } from '../../../../lib/session';

export const metadata: Metadata = { title: 'System · Platform · TicketPulse' };

const LONDON = { timeZone: 'Europe/London' };

function Status({ isUp, up, down }: { isUp: boolean; up: string; down: string }) {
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

function OnOff({ isOn }: { isOn: boolean }) {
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
              <dd className="font-mono text-xs break-all">{database.latestMigration ?? 'None'}</dd>
            </div>
          </dl>
        </Panel>

        <Panel title="Configuration">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
            {(
              [
                ['Release', environment.release],
                ['Environment', environment.nodeEnv],
                ['Node.js', environment.nodeVersion],
                ['Up for', describeDuration(environment.uptimeSeconds)],
                [
                  'Stripe',
                  environment.stripe === 'off' ? 'Not set up' : `${environment.stripe} mode`,
                ],
                ['Email', environment.email === 'mailpit' ? 'Mailpit, on this machine' : 'Resend'],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="flex flex-col gap-0.5">
                <dt className="text-muted">{label}</dt>
                <dd>{value}</dd>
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

      <Panel
        description="Every BullMQ queue the API and worker use, found in Redis"
        title="Background queues"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">Background queues</caption>
            <thead className="text-left text-xs text-muted">
              <tr className="border-b border-separator">
                <th className="py-2 pr-4 font-medium" scope="col">
                  Queue
                </th>
                <th className="py-2 pr-4 font-medium" scope="col">
                  Runs
                </th>
                <th className="py-2 pr-4 text-end font-medium" scope="col">
                  Waiting
                </th>
                <th className="py-2 pr-4 text-end font-medium" scope="col">
                  Active
                </th>
                <th className="py-2 pr-4 text-end font-medium" scope="col">
                  Delayed
                </th>
                <th className="py-2 pr-4 text-end font-medium" scope="col">
                  Failed
                </th>
                <th className="py-2 text-end font-medium" scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-separator">
              {queues.map((queue) => (
                <tr key={queue.name}>
                  <th className="py-2 pr-4 text-left font-mono font-normal" scope="row">
                    {queue.name}
                  </th>
                  <td className="py-2 pr-4 text-muted">
                    {queue.repeatable
                      .map(({ name, every }) => `${name} every ${every}`)
                      .join(', ') || 'When asked'}
                  </td>
                  <td className="py-2 pr-4 text-end tabular-nums">{formatCount(queue.waiting)}</td>
                  <td className="py-2 pr-4 text-end tabular-nums">{formatCount(queue.active)}</td>
                  <td className="py-2 pr-4 text-end tabular-nums">{formatCount(queue.delayed)}</td>
                  <td
                    className={`py-2 pr-4 text-end tabular-nums ${queue.failed > 0 ? 'text-danger' : ''}`}
                  >
                    {formatCount(queue.failed)}
                  </td>
                  <td className="py-2 text-end">
                    {isAdmin && <RetryQueueButton failed={queue.failed} name={queue.name} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel description="Keys are removed from each reason" title="Recent failures">
        {recentFailures.length === 0 ? (
          <p className="text-sm text-muted">No failed jobs.</p>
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
    </div>
  );
}
