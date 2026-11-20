import { bookingsControllerLogEnquiry } from '@mela/api-client';
import { familyBody, type EnquiryValues, type Slot } from '@mela/contracts';

import { api } from '../../shared/session';
import { useVenueCall } from '../../shared/venue-call';

/**
 * Logs a family in one request (doc 22, P1d): held on a free slot, waitlisted on a taken one, or,
 * with no slot, only an enquiry. One request, so a hold the database refuses leaves no enquiry
 * behind, and the person is told why at once.
 */
/** Where the family is logged: held on a free slot, or waitlisted on a taken one. */
type LogAt = { slot: Slot; then: 'HOLD' | 'WAITLIST' };

export function useLogEnquiry(
  organizationId: string,
): (values: EnquiryValues, at?: LogAt) => Promise<string | null> {
  const call = useVenueCall(organizationId);

  return (values, at) =>
    call(() =>
      bookingsControllerLogEnquiry({
        client: api,
        path: { orgId: organizationId },
        body: {
          ...familyBody(values),
          source: values.source,
          slot: at?.slot ?? null,
          then: at?.then ?? 'NOTHING',
        },
      }),
    );
}
