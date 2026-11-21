import {
  checkinControllerAddPeople,
  checkinControllerManifest,
  checkinControllerScan,
  checkinControllerStats,
  checkinControllerSync,
  checkinControllerUndo,
} from '@mela/api-client';
import type { DoorPorts, DoorState } from '@mela/door-core';

import { browserApi } from './browser-api';
import { deviceId } from './device-id';
import { forget, seal, unseal } from './vault';

type WebDoorArgs = { organizationId: string; eventId: string; actorName: string };

/**
 * The web door's side of a `DoorSession` (decision 1004): the API through the browser's client,
 * the event sealed in the vault (decision 952's), and this browser's device id.
 */
export function webDoorPorts({ organizationId, eventId, actorName }: WebDoorArgs): DoorPorts {
  const path = { orgId: organizationId, eventId };
  const vaultName = `event:${organizationId}:${eventId}`;

  return {
    scan: (body, signal) => checkinControllerScan({ client: browserApi, path, body, signal }),
    sync: (body, signal) => checkinControllerSync({ client: browserApi, path, body, signal }),
    manifestPage: (query, signal) =>
      checkinControllerManifest({ client: browserApi, path, query, signal }),
    stats: (signal) => checkinControllerStats({ client: browserApi, path, signal }),
    undo: (ticketId, signal) =>
      checkinControllerUndo({ client: browserApi, path: { ...path, ticketId }, signal }),
    addPeople: (scanId, people, signal) =>
      checkinControllerAddPeople({
        client: browserApi,
        path: { ...path, scanId },
        body: { people },
        signal,
      }),
    load: () => unseal<DoorState>(vaultName),
    save: (state) => (state ? seal(vaultName, state) : forget(vaultName)),
    deviceId: deviceId(),
    actorName,
    newId: () => crypto.randomUUID(),
    now: () => new Date(),
  };
}
