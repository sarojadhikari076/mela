import { attempt, bookingsControllerLogEnquiry } from '@mela/api-client';
import { familyBody, type EnquiryValues, type Slot } from '@mela/contracts';
import { useQueryClient } from '@tanstack/react-query';

import { useProblem } from '../../shared/problem';
import { api } from '../../shared/session';

import { venueKey } from './calendar-query';

/**
 * Logs a family at a slot in one request (doc 22, P1d): held when the slot is free, waitlisted
 * when it's taken. One request, so a hold the database refuses leaves no enquiry behind, and the
 * person is told why at once. Done, the venue's answers are read again before it resolves, so the
 * calendar under the sheet already shows the hold as the sheet closes.
 */
export function useLogAtSlot(
  organizationId: string,
): (slot: Slot, then: 'HOLD' | 'WAITLIST', values: EnquiryValues) => Promise<string | null> {
  const queryClient = useQueryClient();
  const sayProblem = useProblem();

  return async (slot, then, values) => {
    const result = await attempt(() =>
      bookingsControllerLogEnquiry({
        client: api,
        path: { orgId: organizationId },
        body: { ...familyBody(values), source: values.source, slot, then },
      }),
    );

    if (!result.ok) {
      return sayProblem(result);
    }

    await queryClient.invalidateQueries({ queryKey: venueKey(organizationId) });

    return null;
  };
}
