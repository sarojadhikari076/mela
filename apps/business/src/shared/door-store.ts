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

export function doorStore(userId: string, eventId: string, organizationId: string): DoorStore {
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
            'INSERT INTO door (event_id, organization_id, state, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(event_id) DO UPDATE SET organization_id = excluded.organization_id, state = excluded.state, updated_at = excluded.updated_at',
            eventId,
            organizationId,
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

/** An event with scans this account hasn't sent, and whose it is. */
export type WaitingDoor = { eventId: string; organizationId: string };

/** The events whose scans are still on this account's phone, for sending from the background. */
export async function waitingDoors(userId: string): Promise<WaitingDoor[]> {
  const rows = await openAccountDatabase(APP, userId).getAllAsync<{
    event_id: string;
    organization_id: string;
    state: string;
  }>('SELECT event_id, organization_id, state FROM door');

  return rows
    .filter(
      ({ organization_id: organizationId, state }) =>
        organizationId !== '' && (JSON.parse(state) as DoorState).queue.length > 0,
    )
    .map(({ event_id: eventId, organization_id: organizationId }) => ({
      eventId,
      organizationId,
    }));
}

/** Events a door screen has open now, each with its own session writing to it. */
const OPEN_DOORS = new Map<string, number>();

/**
 * Marks an event's door as open on screen until the returned function is called, so the
 * background leaves it to the screen's session: two sessions writing one event's queue could
 * lose a scan (decision 1007). Android can run the task while the app is in front.
 */
export function holdDoor(eventId: string): () => void {
  OPEN_DOORS.set(eventId, (OPEN_DOORS.get(eventId) ?? 0) + 1);

  return () => {
    const held = (OPEN_DOORS.get(eventId) ?? 1) - 1;

    if (held > 0) {
      OPEN_DOORS.set(eventId, held);
    } else {
      OPEN_DOORS.delete(eventId);
    }
  };
}

export function isDoorOpen(eventId: string): boolean {
  return OPEN_DOORS.has(eventId);
}

const IN_USE = 'account-in-use';

/**
 * The account whose session the app uses, kept as it changes: the background has no screen to
 * ask, and only this account's scans can be sent with that session (decision 1007).
 */
export function rememberAccountInUse(userId: string | null): void {
  PHONE.write(IN_USE, userId ?? '');
}

export function accountInUse(): string | null {
  const userId = PHONE.read(IN_USE);

  return userId === null || userId === '' ? null : userId;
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
