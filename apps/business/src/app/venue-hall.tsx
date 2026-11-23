import {
  venueControllerCreateHall,
  venueControllerRemoveHall,
  venueControllerUpdateHall,
} from '@mela/api-client';
import { toCurrencyCode } from '@mela/contracts';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useTranslations } from 'use-intl';

import { venueSetupQuery } from '../features/bookings/bookings-query';
import { HallForm } from '../features/venue-setup/hall-form';
import { useVenueChange } from '../features/venue-setup/use-venue-change';
import { useActiveOrganisation } from '../shared/organisations';
import { api } from '../shared/session';
import { SheetPage, SheetWaiting } from '../shared/sheet-page';

/** Settings › Halls and prices › a hall, or a new one, as a page sheet (decision 1020). */
export default function VenueHallRoute() {
  const t = useTranslations('venue.hall');
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { organisation } = useActiveOrganisation();
  const orgId = organisation?.id ?? '';
  const setup = useQuery({ ...venueSetupQuery(orgId), enabled: organisation !== null });
  const change = useVenueChange(orgId);
  const hall = setup.data?.halls.find((each) => each.id === id);

  if (setup.data === undefined || (id !== undefined && hall === undefined)) {
    return <SheetWaiting />;
  }

  return (
    <SheetPage title={hall ? t('editTitle') : t('addTitle')}>
      <HallForm
        currency={toCurrencyCode(setup.data.currency)}
        hall={hall}
        halls={setup.data.halls}
        onRemove={
          hall &&
          (() => {
            change.remove({
              name: hall.name,
              body: t('removeBody'),
              request: () =>
                venueControllerRemoveHall({ client: api, path: { orgId, hallId: hall.id } }),
            });
          })
        }
        onSave={(body) =>
          change.save(
            () =>
              hall
                ? venueControllerUpdateHall({ client: api, path: { orgId, hallId: hall.id }, body })
                : venueControllerCreateHall({ client: api, path: { orgId }, body }),
            hall ? t('saved') : t('added'),
          )
        }
        shifts={setup.data.shifts}
      />
    </SheetPage>
  );
}
