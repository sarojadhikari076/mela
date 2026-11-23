import type { PlatformSystem } from '@mela/contracts';
import { describeBytes, describeDuration, formatCount, formatDate } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { Chip } from 'heroui-native';
import { View } from 'react-native';

export type SystemPageProps = {
  system: PlatformSystem;
  /** Opens a queue's menu, to retry its failed jobs; undefined for support. */
  onQueue?: (name: string) => void;
};

const yesNo = (on: boolean) => (on ? 'On' : 'Off');

const STRIPE_LABELS = { test: 'Test mode', live: 'Live', off: 'Off' } as const;

/** Whether the API, its database, Redis and the worker are up now. */
function Health({ system }: Pick<SystemPageProps, 'system'>) {
  const { readiness, environment } = system;
  const isReady = readiness.status === 'ready';
  const isWorking = readiness.worker.status === 'running';

  return (
    <ListCard look="inset">
      <ListRow
        title="The API"
        trailing={
          <Chip color={isReady ? 'success' : 'danger'} size="sm" variant="soft">
            {isReady ? 'Ready' : 'Unavailable'}
          </Chip>
        }
        valueDetail={`Up ${describeDuration(environment.uptimeSeconds)}`}
      />
      <ListRow
        subtitle={
          readiness.worker.lastHeartbeatAt === null
            ? 'No heartbeat yet'
            : `Last heard ${formatDate(readiness.worker.lastHeartbeatAt)}`
        }
        title="The worker"
        trailing={
          <Chip color={isWorking ? 'success' : 'danger'} size="sm" variant="soft">
            {isWorking ? 'Running' : 'Stopped'}
          </Chip>
        }
      />
      <ListRow title="Release" value={environment.release} />
    </ListCard>
  );
}

/** How the API is set up: payments, email, sign-in and safety. */
function Setup({ system }: Pick<SystemPageProps, 'system'>) {
  const { environment, database, outbox } = system;

  return (
    <Section title="Set up">
      <ListCard look="inset">
        <ListRow title="Stripe" value={STRIPE_LABELS[environment.stripe]} />
        <ListRow title="Email" value={environment.email === 'resend' ? 'Resend' : 'Mailpit'} />
        <ListRow title="Two-step for staff" value={yesNo(environment.twoFactorRequired)} />
        <ListRow title="Rate limits" value={yesNo(environment.rateLimits)} />
        <ListRow
          title="Sign in with Google, Apple"
          value={`${yesNo(environment.googleSignIn)}, ${yesNo(environment.appleSignIn)}`}
        />
        <ListRow
          title="Database"
          value={describeBytes(database.sizeBytes)}
          valueDetail={`${formatCount(database.migrations)} migrations`}
        />
        <ListRow
          title="Outbox waiting"
          value={formatCount(outbox.pending)}
          valueDetail={
            outbox.oldestPendingAt === null
              ? undefined
              : `Since ${formatDate(outbox.oldestPendingAt)}`
          }
        />
      </ListCard>
    </Section>
  );
}

/**
 * How Mela stands now (decision 1032), the dashboard's System on a phone: the API and the worker,
 * how it's set up, each queue's jobs, and the latest failures. An admin retries a queue's failed
 * jobs from its menu.
 */
export function SystemPage({ system, onQueue }: SystemPageProps) {
  return (
    <SettingsPage>
      <Health system={system} />
      <Setup system={system} />
      <Section title="Queues">
        <ListCard look="inset">
          {system.queues.map((queue) => (
            <ListRow
              key={queue.name}
              onPress={
                onQueue !== undefined && queue.failed > 0
                  ? () => {
                      onQueue(queue.name);
                    }
                  : undefined
              }
              pressOpens="menu"
              subtitle={`${formatCount(queue.waiting)} waiting · ${formatCount(queue.active)} running · ${formatCount(queue.delayed)} later`}
              title={queue.name}
              trailing={
                queue.failed > 0 ? (
                  <Chip color="danger" size="sm" variant="soft">
                    {`${formatCount(queue.failed)} failed`}
                  </Chip>
                ) : undefined
              }
            />
          ))}
        </ListCard>
      </Section>
      {system.recentFailures.length > 0 && (
        <Section title="Latest failures">
          <ListCard look="inset">
            {system.recentFailures.map((failure) => (
              <View className="gap-1 px-4 py-3" key={`${failure.queue}:${failure.id}`}>
                <Text className="text-[15px] text-foreground">{`${failure.queue} · ${failure.name}`}</Text>
                <Text className="text-[13px] text-muted">{failure.reason}</Text>
                <Text className="text-xs text-muted">
                  {`${formatCount(failure.attempts)} tries${failure.failedAt === null ? '' : `, ${formatDate(failure.failedAt)}`}`}
                </Text>
              </View>
            ))}
          </ListCard>
        </Section>
      )}
    </SettingsPage>
  );
}
