import {
  platformOrganizerChecksControllerDetail,
  platformOrganizerChecksControllerList,
} from '@mela/api-client';
import {
  organizerCheckListSchema,
  staffOrganizerCheckSchema,
  type ListOrganizerChecksQuery,
} from '@mela/contracts';
import { formatDateTime, HOME_TIME_ZONE } from '@mela/i18n';

import { read, signedIn } from './platform';

/** The console's queue of organiser checks (decision 464), with each sent time written here. */
export async function listPlatformOrganizerChecks(query: ListOrganizerChecksQuery) {
  const page = await read(
    organizerCheckListSchema,
    'organiser checks',
    platformOrganizerChecksControllerList({ ...(await signedIn()), query }),
  );

  return {
    ...page,
    items: page.items.map((row) => ({
      ...row,
      when: row.submittedAt ? formatDateTime(row.submittedAt, { timeZone: HOME_TIME_ZONE }) : '—',
    })),
  };
}

export async function getPlatformOrganizerCheck(organizationId: string) {
  return read(
    staffOrganizerCheckSchema,
    "the organiser's check",
    platformOrganizerChecksControllerDetail({
      ...(await signedIn()),
      path: { id: organizationId },
    }),
  );
}
