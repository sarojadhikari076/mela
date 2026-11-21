import {
  checkinControllerAddPeople,
  checkinControllerManifest,
  checkinControllerScan,
  checkinControllerStats,
  checkinControllerSync,
  checkinControllerUndo,
} from '@mela/api-client';
import type { DoorPorts } from '@mela/door-core';
import { randomUUID } from 'expo-crypto';

import { doorStore, phoneDeviceId } from '../../shared/door-store';
import { api } from '../../shared/session';

type NativeDoorArgs = {
  organizationId: string;
  eventId: string;
  userId: string;
  actorName: string;
};

/**
 * Mela Business's side of a `DoorSession` (decision 1005): the API through the app's client, the
 * event kept in the account's encrypted database, and this phone's device id.
 */
export function nativeDoorPorts({
  organizationId,
  eventId,
  userId,
  actorName,
}: NativeDoorArgs): DoorPorts {
  const path = { orgId: organizationId, eventId };
  const store = doorStore(userId, eventId);

  return {
    scan: (body, signal) => checkinControllerScan({ client: api, path, body, signal }),
    sync: (body, signal) => checkinControllerSync({ client: api, path, body, signal }),
    manifestPage: (query, signal) =>
      checkinControllerManifest({ client: api, path, query, signal }),
    stats: (signal) => checkinControllerStats({ client: api, path, signal }),
    undo: (ticketId, signal) =>
      checkinControllerUndo({ client: api, path: { ...path, ticketId }, signal }),
    addPeople: (scanId, people, signal) =>
      checkinControllerAddPeople({
        client: api,
        path: { ...path, scanId },
        body: { people },
        signal,
      }),
    load: store.load,
    save: store.save,
    deviceId: phoneDeviceId(),
    actorName,
    newId: randomUUID,
    now: () => new Date(),
  };
}
