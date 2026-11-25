import { BackgroundTaskResult, registerTaskAsync } from 'expo-background-task';
import { defineTask } from 'expo-task-manager';
import { useEffect } from 'react';

import { sendWaitingGifts } from './gift-sending';
import { isTableOnScreen, saveTable, waitingTables } from './gift-store';
import { auth } from './session';

/** The task that sends the gift table's waiting gifts while the app is away (decision 1045). */
const GIFT_SEND_TASK = 'mela-gift-send';

/** As often as the phone allows; iOS and Android decide when, at fifteen minutes at best. */
const EVERY_MINUTES = 15;

/** Who is signed in, as the session kept in the secure store says; null with nobody. */
async function signedInAccount(): Promise<string | null> {
  const { data } = await auth.getSession();

  return data?.user.id ?? null;
}

/**
 * Sends every gift table on this phone with gifts waiting that the signed-in account wrote, on its
 * session (decision 1127); a table open on screen is left to its own loop. How many tables it
 * tried. Every write is keyed, so racing the screen's loop writes nothing twice.
 */
async function sendWaitingGiftTables(): Promise<number> {
  const tables = (await waitingTables()).filter(({ bookingId }) => !isTableOnScreen(bookingId));

  if (tables.length === 0) {
    return 0;
  }

  const writer = await signedInAccount();
  let tried = 0;

  for (const table of tables) {
    if (writer !== null && table.writer === writer) {
      let book = table;

      tried += 1;
      await sendWaitingGifts({
        current: () => book,
        save: async (next) => {
          await saveTable(table.bookingId, next);
          book = next;
        },
      });
    }
  }

  return tried;
}

// Defined as the app's code loads, so the OS finds it when it wakes the app with no screen.
defineTask(GIFT_SEND_TASK, async () => {
  try {
    await sendWaitingGiftTables();

    return BackgroundTaskResult.Success;
  } catch {
    return BackgroundTaskResult.Failed;
  }
});

/** Asks the phone to run the task now and then; registering again is harmless. */
export function useGiftsInBackground(): void {
  useEffect(() => {
    registerTaskAsync(GIFT_SEND_TASK, { minimumInterval: EVERY_MINUTES }).catch(() => undefined);
  }, []);
}
