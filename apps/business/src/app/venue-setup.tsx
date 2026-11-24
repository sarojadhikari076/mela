import { attempt, venueControllerCreateShift } from '@mela/api-client';
import { roleCan } from '@mela/contracts';
import { useToast } from '@mela/native/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter, type Href } from 'expo-router';
import { useRef } from 'react';
import { useTranslations } from 'use-intl';

import { venueSetupQuery } from '../features/bookings/bookings-query';
import { useVenueRemove } from '../features/venue-setup/use-venue-remove';
import { VenueSetupScreen, type VenuePart } from '../features/venue-setup/venue-setup-screen';
import { useActiveOrganisation } from '../shared/organisations';
import { useProblem } from '../shared/problem';
import { api } from '../shared/session';
import { venueKey } from '../shared/venue-call';

/** Each part's sheet, opened with the thing's id, or none for a new one. */
const SHEETS = {
  hall: '/venue-hall',
  shift: '/venue-shift',
  package: '/venue-package',
  addOn: '/venue-add-on',
  peak: '/venue-peak',
} as const satisfies Record<VenuePart, Href>;

const HOUR = 60;

/** The shifts most palaces let (doc 22): a morning, the whole day, and an evening (827). */
const USUAL_SHIFTS = [
  { key: 'morning', startMinute: 10 * HOUR, endMinute: 15 * HOUR },
  { key: 'wholeDay', startMinute: 10 * HOUR, endMinute: 22 * HOUR },
  { key: 'evening', startMinute: 17 * HOUR, endMinute: 22 * HOUR },
] as const;

/** Settings › Halls and prices (decision 1020): the venue, read, and where each row goes. */
export default function VenueSetupRoute() {
  const pages = useTranslations('orgPages');
  const shiftWords = useTranslations('venue.shift');
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();
  const { organisation } = useActiveOrganisation();
  const orgId = organisation?.id ?? '';
  const setup = useQuery({ ...venueSetupQuery(orgId), enabled: organisation !== null });
  const remove = useVenueRemove(orgId);
  const isAdding = useRef(false);

  if (organisation === null) {
    return null;
  }

  // Added one after another, so a refusal stops at the shift that failed and says why.
  const addUsualShifts = async () => {
    if (isAdding.current) {
      return;
    }

    isAdding.current = true;
    let isDone = true;

    for (const { key, startMinute, endMinute } of USUAL_SHIFTS) {
      const result = await attempt(() =>
        venueControllerCreateShift({
          client: api,
          path: { orgId },
          body: { name: shiftWords(`preset.${key}`), startMinute, endMinute },
        }),
      );

      if (!result.ok) {
        toast.show({ variant: 'danger', label: sayProblem(result) });
        isDone = false;
        break;
      }
    }

    await queryClient.invalidateQueries({ queryKey: venueKey(orgId) });
    isAdding.current = false;

    if (isDone) {
      toast.show({ variant: 'success', label: shiftWords('presetsAdded') });
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: pages('venue') }} />
      <VenueSetupScreen
        canEdit={roleCan(organisation.role, 'write', 'Hall')}
        failed={setup.isError}
        onAddUsualShifts={() => {
          void addUsualShifts();
        }}
        onOpen={(part, id) => {
          router.push({ pathname: SHEETS[part], params: id === undefined ? {} : { id } });
        }}
        onRemove={remove}
        onOpenTerms={() => {
          router.push('/venue-terms');
        }}
        onRetry={() => {
          void setup.refetch();
        }}
        setup={setup.data}
      />
    </>
  );
}
