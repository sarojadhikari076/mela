import {
  getCurrentUser as fetchCurrentUser,
  listMembers,
  listMemberships,
} from '@ticketpulse/api-client';
import { headers } from 'next/headers';
import { cache } from 'react';

import { getApiClient } from './api';

async function getCookie(): Promise<string> {
  return (await headers()).get('cookie') ?? '';
}

/** Asks the API, so a revoked session stops working straight away. Cached per request. */
export const getCurrentUser = cache(async () =>
  fetchCurrentUser(getApiClient(), await getCookie()),
);

export const getMemberships = cache(async () => listMemberships(getApiClient(), await getCookie()));

/** The session's choice, or the first organization if that's unset or no longer valid. */
export const getActiveMembership = cache(async () => {
  const [user, memberships] = await Promise.all([getCurrentUser(), getMemberships()]);

  return memberships.find(({ id }) => id === user?.activeOrganizationId) ?? memberships[0] ?? null;
});

export async function getMembers(organizationId: string) {
  return listMembers(getApiClient(), await getCookie(), organizationId);
}
