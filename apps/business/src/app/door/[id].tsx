import type { DoorEvent } from '@mela/contracts';
import { BELOW_HEADER, Screen } from '@mela/native/screen';
import { EmptyState, ErrorState } from '@mela/native/ui/empty-state';
import { useQuery } from '@tanstack/react-query';
import { NotificationFeedbackType, notificationAsync } from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { Stack, useLocalSearchParams } from 'expo-router';
import { SkeletonGroup } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { doorEventsQuery } from '../../features/door/door-events-query';
import { ScannerScreen } from '../../features/door/scanner-screen';
import { useDoor, type DoorAnswer } from '../../features/door/use-door';
import { toneOf } from '../../features/door/verdict-card';
import { playVerdict } from '../../features/door/verdict-sound';
import { useActiveOrganisation } from '../../shared/organisations';
import { PHONE } from '../../shared/phone';
import { refreshSession, useCurrentSession } from '../../shared/session';

const FEEL = {
  success: NotificationFeedbackType.Success,
  warning: NotificationFeedbackType.Warning,
  danger: NotificationFeedbackType.Error,
} as const;

/** A verdict felt and heard as well as seen, for a door looking at the queue, not the phone. */
function feel(answer: DoorAnswer): void {
  const tone = toneOf(answer);

  void notificationAsync(FEEL[tone]).catch(() => undefined);
  playVerdict(tone);
}

/** The door for one event, from the list it was chosen from (decision 1005). */
export default function DoorEventRoute() {
  // A door's phone stays awake while it's on the door (decision 1063): a steward's screen going
  // dark between guests means unlocking it again at the front of a queue.
  useKeepAwake();

  const { id: eventId } = useLocalSearchParams<{ id: string }>();
  const { organisation } = useActiveOrganisation();
  const { account, user } = useCurrentSession();
  const events = useQuery({ ...doorEventsQuery(organisation?.id ?? ''), enabled: !!organisation });
  const event = events.data?.find(({ id }) => id === eventId);

  if (!organisation || !account || !user) {
    return null;
  }

  if (event === undefined) {
    const state = events.isError ? 'failed' : events.data === undefined ? 'loading' : 'missing';

    return <Opening onRetry={() => void events.refetch()} state={state} />;
  }

  return (
    <EventDoor
      actorName={user.name}
      event={event}
      organizationId={organisation.id}
      userId={account.userId}
    />
  );
}

type OpeningProps = { state: 'loading' | 'failed' | 'missing'; onRetry: () => void };

/**
 * Until the door's events arrive: the scanner's own shape, its status pill, its camera and its
 * bar; or why they couldn't be read, with the way to try again; or that this event isn't one of
 * today's for this account.
 */
function Opening({ state, onRetry }: OpeningProps) {
  const t = useTranslations('door');
  const body = {
    loading: (
      <SkeletonGroup className="flex-1 gap-3" isLoading>
        <SkeletonGroup.Item className="h-8 w-40 rounded-full" />
        <SkeletonGroup.Item className="flex-1 rounded-3xl" />
        <SkeletonGroup.Item className="h-12 rounded-2xl" />
      </SkeletonGroup>
    ),
    failed: <ErrorState onRetry={onRetry} retry={t('retry')} title={t('failed')} />,
    missing: <EmptyState description={t('emptyBody')} icon="scan" title={t('empty')} />,
  }[state];

  return (
    <Screen edges={BELOW_HEADER}>
      <View className="flex-1 px-5 pb-2 pt-3">{body}</View>
    </Screen>
  );
}

type EventDoorProps = {
  event: DoorEvent;
  organizationId: string;
  userId: string;
  actorName: string;
};

function EventDoor({ event, organizationId, userId, actorName }: EventDoorProps) {
  const gateKey = `door-gate-${event.id}`;
  const [gateId, setGateId] = useState<string | null>(
    () => PHONE.read(gateKey) ?? event.gates[0]?.id ?? null,
  );
  const door = useDoor({
    organizationId,
    eventId: event.id,
    userId,
    actorName,
    // The API no longer takes the session: read it again, which signs the app out (994).
    onSessionEnded: refreshSession,
  });

  return (
    <>
      <Stack.Screen options={{ title: event.name }} />
      <ScannerScreen
        door={door}
        event={event}
        gateId={gateId}
        onGate={(id) => {
          PHONE.write(gateKey, id);
          setGateId(id);
        }}
        onVerdict={feel}
      />
    </>
  );
}
