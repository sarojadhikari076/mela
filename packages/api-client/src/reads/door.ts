import { signedIn, unlessForbidden, type ApiClient } from '../client.js';
import {
  checkinControllerStats,
  doorControllerListGates,
  doorControllerListStaff,
} from '../generated/sdk.gen.js';
import type {
  CheckinStatsDtoOutput,
  EventStaffListDtoOutput,
  GateListDtoOutput,
} from '../generated/types.gen.js';

export async function listGates(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<GateListDtoOutput | null> {
  return unlessForbidden(
    'gates',
    await doorControllerListGates({ ...signedIn(client, cookie), path: { orgId, eventId } }),
  );
}

export async function listEventStaff(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<EventStaffListDtoOutput | null> {
  return unlessForbidden(
    'door staff',
    await doorControllerListStaff({ ...signedIn(client, cookie), path: { orgId, eventId } }),
  );
}

export async function getCheckinStats(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<CheckinStatsDtoOutput | null> {
  return unlessForbidden(
    'check-in figures',
    await checkinControllerStats({ ...signedIn(client, cookie), path: { orgId, eventId } }),
  );
}
