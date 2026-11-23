import { accountControllerFamilySessions, attempt } from '@mela/api-client';
import { accountFamilySessionsSchema } from '@mela/contracts';
import { BackgroundTaskResult, registerTaskAsync } from 'expo-background-task';
import { defineTask } from 'expo-task-manager';
import { useEffect } from 'react';

import { readKeptProofs, type FamilyProof } from './family/kept-proofs';
import { sendWaitingGifts } from './gift-sending';
import { isTableOnScreen, saveTable, waitingTables } from './gift-store';
import { api } from './session';

/** The task that sends the gift table's waiting gifts while the app is away (decision 1045). */
const GIFT_SEND_TASK = 'mela-gift-send';

/** As often as the phone allows; iOS and Android decide when, at fifteen minutes at best. */
const EVERY_MINUTES = 15;

/** The account's proofs, if one is signed in and the API answers; none otherwise. */
async function accountProofs(): Promise<FamilyProof[]> {
  const result = await attempt(() => accountControllerFamilySessions({ client: api }));

  return result.ok ? accountFamilySessionsSchema.parse(result.data).items : [];
}

/**
 * Sends every gift table on this phone with gifts waiting, each with a proof for the number that
 * wrote it, from the account or kept here; a table open on screen is left to its own loop. How
 * many tables it tried. Every write is keyed, so racing the screen's loop writes nothing twice.
 */
async function sendWaitingGiftTables(): Promise<number> {
  const tables = (await waitingTables()).filter(({ bookingId }) => !isTableOnScreen(bookingId));

  if (tables.length === 0) {
    return 0;
  }

  const proofs = [...(await accountProofs()), ...(await readKeptProofs())];
  let tried = 0;

  for (const table of tables) {
    const proof = proofs.find(({ phone }) => phone === `+${table.writer}`);

    if (proof !== undefined) {
      let book = table;

      tried += 1;
      await sendWaitingGifts({
        current: () => book,
        token: proof.token,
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
