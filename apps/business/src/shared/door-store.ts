import { rolesWith, type OrganizationRole } from '@mela/contracts';
import type { DoorState } from '@mela/door-core';
import { accountsWithDatabases, openAccountDatabase } from '@mela/native/vault';
import { randomUUID } from 'expo-crypto';

import { PHONE } from './phone';
import { APP } from './session';

/** Who may scan at a door: the roles that do check-in (decision 1005). */
const SCANNERS = rolesWith('write', 'Checkin');

export function canScan(role: OrganizationRole): boolean {
  return SCANNERS.includes(role);
}

/** What the door keeps for an event, in its account's encrypted database (doc 23's Offline). */
export type DoorStore = {
  load: () => Promise<DoorState | null>;
  save: (state: DoorState | null) => Promise<void>;
};

export function doorStore(userId: string, eventId: string): DoorStore {
  const database = openAccountDatabase(APP, userId);

  return {
    load: async () => {
      const row = await database.getFirstAsync<{ state: string }>(
        'SELECT state FROM door WHERE event_id = ?',
        eventId,
      );

      return row ? (JSON.parse(row.state) as DoorState) : null;
    },
    save: async (state) => {
      await (state
        ? database.runAsync(
            'INSERT INTO door (event_id, state, updated_at) VALUES (?, ?, ?) ON CONFLICT(event_id) DO UPDATE SET state = excluded.state, updated_at = excluded.updated_at',
            eventId,
            JSON.stringify(state),
            new Date().toISOString(),
          )
        : database.runAsync('DELETE FROM door WHERE event_id = ?', eventId));
    },
  };
}

/**
 * Scans the door let in on this phone and hasn't sent, for these accounts or every one on the
 * phone: signing out deletes the database they're in, so the door asks first (doc 23).
 */
export async function unsentScans(userIds = accountsWithDatabases(APP)): Promise<number> {
  let count = 0;

  for (const userId of userIds) {
    const rows = await openAccountDatabase(APP, userId).getAllAsync<{ state: string }>(
      'SELECT state FROM door',
    );

    for (const { state } of rows) {
      count += (JSON.parse(state) as DoorState).queue.length;
    }
  }

  return count;
}

const DEVICE = 'door-device';

/** Names this phone in its scans, so staff can tell which one let someone in. */
export function phoneDeviceId(): string {
  const known = PHONE.read(DEVICE);

  if (known !== null) {
    return known;
  }

  const made = randomUUID();

  PHONE.write(DEVICE, made);

  return made;
}
