import {
  priceCardControllerCreatePeakPrice,
  priceCardControllerRemovePeakPrice,
  priceCardControllerUpdatePeakPrice,
} from '@mela/api-client';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useTranslations } from 'use-intl';

import { venueSetupQuery } from '../features/bookings/bookings-query';
import { PeakForm } from '../features/venue-setup/peak-form';
import { useVenueChange } from '../features/venue-setup/use-venue-change';
import { useActiveOrganisation } from '../shared/organisations';
import { api } from '../shared/session';
import { SheetPage, SheetWaiting } from '../shared/sheet-page';

/** Settings › Halls and prices › a peak price, or a new one, as a page sheet (decision 1020). */
export default function VenuePeakRoute() {
  const t = useTranslations('venue.peak');
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { organisation } = useActiveOrganisation();
  const orgId = organisation?.id ?? '';
  const setup = useQuery({ ...venueSetupQuery(orgId), enabled: organisation !== null });
  const change = useVenueChange(orgId);
  const item = setup.data?.peakPrices.find((each) => each.id === id);

  if (setup.data === undefined || (id !== undefined && item === undefined)) {
    return <SheetWaiting />;
  }

  return (
    <SheetPage title={item ? t('editTitle') : t('addTitle')}>
      <PeakForm
        item={item}
        onRemove={
          item &&
          (() => {
            change.remove({
              name: item.name,
              body: t('removeBody'),
              request: () =>
                priceCardControllerRemovePeakPrice({
                  client: api,
                  path: { orgId, peakPriceId: item.id },
                }),
            });
          })
        }
        onSave={(body) =>
          change.save(
            () =>
              item
                ? priceCardControllerUpdatePeakPrice({
                    client: api,
                    path: { orgId, peakPriceId: item.id },
                    body,
                  })
                : priceCardControllerCreatePeakPrice({ client: api, path: { orgId }, body }),
            item ? t('saved') : t('added'),
          )
        }
      />
    </SheetPage>
  );
}
