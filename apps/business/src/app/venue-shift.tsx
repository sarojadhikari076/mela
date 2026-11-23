import {
  venueControllerCreateShift,
  venueControllerRemoveShift,
  venueControllerUpdateShift,
} from '@mela/api-client';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useTranslations } from 'use-intl';

import { venueSetupQuery } from '../features/bookings/bookings-query';
import { ShiftForm } from '../features/venue-setup/shift-form';
import { useVenueChange } from '../features/venue-setup/use-venue-change';
import { useActiveOrganisation } from '../shared/organisations';
import { api } from '../shared/session';
import { FormSheet, SheetWaiting } from '../shared/sheet-page';

/** Settings › Halls and prices › a shift, or a new one, as a fitted sheet (decision 1020). */
export default function VenueShiftRoute() {
  const t = useTranslations('venue.shift');
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { organisation } = useActiveOrganisation();
  const orgId = organisation?.id ?? '';
  const setup = useQuery({ ...venueSetupQuery(orgId), enabled: organisation !== null });
  const change = useVenueChange(orgId);
  const shift = setup.data?.shifts.find((each) => each.id === id);

  // An id the venue no longer has, from a sheet left open while it was removed, opens nothing.
  if (setup.data === undefined || (id !== undefined && shift === undefined)) {
    return <SheetWaiting />;
  }

  return (
    <FormSheet title={shift ? t('editTitle') : t('addTitle')}>
      <ShiftForm
        onRemove={
          shift &&
          (() => {
            change.remove({
              name: shift.name,
              body: t('removeBody'),
              request: () =>
                venueControllerRemoveShift({ client: api, path: { orgId, shiftId: shift.id } }),
            });
          })
        }
        onSave={(body) =>
          change.save(
            () =>
              shift
                ? venueControllerUpdateShift({
                    client: api,
                    path: { orgId, shiftId: shift.id },
                    body,
                  })
                : venueControllerCreateShift({ client: api, path: { orgId }, body }),
            shift ? t('saved') : t('added'),
          )
        }
        shift={shift}
      />
    </FormSheet>
  );
}
