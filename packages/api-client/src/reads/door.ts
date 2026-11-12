import { signedIn, unlessForbidden, type ApiClient } from '../client.js';
import {
  boxOfficeControllerListAllocations,
  boxOfficeControllerReport,
  checkinControllerStats,
  doorControllerListGates,
  doorControllerListStaff,
} from '../generated/sdk.gen.js';
import type {
  AllocationListDtoOutput,
  BoxOfficeReportDtoOutput,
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

/** What is set aside for each seller (decision 457). Null for a role that can't see it. */
export async function listAllocations(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<AllocationListDtoOutput | null> {
  return unlessForbidden(
    'allocations',
    await boxOfficeControllerListAllocations({
      ...signedIn(client, cookie),
      path: { orgId, eventId },
    }),
  );
}

/** Each seller's takings at the box office, by how they were paid (decision 456). */
export async function getBoxOfficeReport(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId: string,
): Promise<BoxOfficeReportDtoOutput | null> {
  return unlessForbidden(
    'box office takings',
    await boxOfficeControllerReport({ ...signedIn(client, cookie), path: { orgId, eventId } }),
  );
}
