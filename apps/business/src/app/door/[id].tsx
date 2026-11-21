import type { DoorEvent } from '@mela/contracts';
import { useQuery } from '@tanstack/react-query';
import { NotificationFeedbackType, notificationAsync } from 'expo-haptics';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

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
  const { id: eventId } = useLocalSearchParams<{ id: string }>();
  const { organisation } = useActiveOrganisation();
  const { account, user } = useCurrentSession();
  const events = useQuery({ ...doorEventsQuery(organisation?.id ?? ''), enabled: !!organisation });
  const event = events.data?.find(({ id }) => id === eventId);

  if (!organisation || !account || !user || !event) {
    return null;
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
