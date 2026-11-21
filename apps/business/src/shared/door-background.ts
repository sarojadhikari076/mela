import { DoorSession } from '@mela/door-core';
import { BackgroundTaskResult, registerTaskAsync } from 'expo-background-task';
import { defineTask } from 'expo-task-manager';
import { useEffect } from 'react';

import { nativeDoorPorts } from './door-ports';
import { accountInUse, isDoorOpen, rememberAccountInUse, waitingDoors } from './door-store';
import { useCurrentSession } from './session';

/** The task that sends the door's waiting scans while the app is away (decision 1007). */
const DOOR_SEND_TASK = 'mela-door-send';

/** As often as the phone allows; iOS and Android decide when, at fifteen minutes at best. */
const EVERY_MINUTES = 15;

/**
 * Sends the scans the account in use let in and hasn't sent, event by event: each event's
 * session opens, which sends its queue and reads what changed. A door open on screen sends its
 * own, and another account's wait for it to be in use, as only this one's session is on the API
 * client. How many events it tried.
 */
export async function sendWaitingScans(): Promise<number> {
  const userId = accountInUse();

  if (userId === null) {
    return 0;
  }

  const doors = (await waitingDoors(userId)).filter(({ eventId }) => !isDoorOpen(eventId));

  for (const { eventId, organizationId } of doors) {
    await new DoorSession(
      nativeDoorPorts({ organizationId, eventId, userId, actorName: '' }),
    ).open();
  }

  return doors.length;
}

// Defined as the app's code loads, so the OS finds it when it wakes the app with no screen.
defineTask(DOOR_SEND_TASK, async () => {
  try {
    await sendWaitingScans();

    return BackgroundTaskResult.Success;
  } catch {
    return BackgroundTaskResult.Failed;
  }
});

/**
 * Keeps the account in use where the background can read it, and asks the phone to run the task
 * now and then. Registering again is harmless.
 */
export function useDoorInBackground(): void {
  const { account } = useCurrentSession();
  const userId = account?.userId ?? null;

  useEffect(() => {
    rememberAccountInUse(userId);

    if (userId !== null) {
      registerTaskAsync(DOOR_SEND_TASK, { minimumInterval: EVERY_MINUTES }).catch(() => undefined);
    }
  }, [userId]);
}
