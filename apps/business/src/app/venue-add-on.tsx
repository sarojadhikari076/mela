import {
  priceCardControllerCreateAddOn,
  priceCardControllerRemoveAddOn,
  priceCardControllerUpdateAddOn,
} from '@mela/api-client';
import { toCurrencyCode } from '@mela/contracts';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useTranslations } from 'use-intl';

import { venueSetupQuery } from '../features/bookings/bookings-query';
import { AddOnForm } from '../features/venue-setup/add-on-form';
import { useVenueChange } from '../features/venue-setup/use-venue-change';
import { useActiveOrganisation } from '../shared/organisations';
import { api } from '../shared/session';
import { FormSheet, SheetWaiting } from '../shared/sheet-page';

/** Settings › Halls and prices › an add-on, or a new one, as a fitted sheet (decision 1020). */
export default function VenueAddOnRoute() {
  const t = useTranslations('venue.addOn');
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { organisation } = useActiveOrganisation();
  const orgId = organisation?.id ?? '';
  const setup = useQuery({ ...venueSetupQuery(orgId), enabled: organisation !== null });
  const change = useVenueChange(orgId);
  const item = setup.data?.addOns.find((each) => each.id === id);

  if (setup.data === undefined || (id !== undefined && item === undefined)) {
    return <SheetWaiting />;
  }

  return (
    <FormSheet title={item ? t('editTitle') : t('addTitle')}>
      <AddOnForm
        currency={toCurrencyCode(setup.data.currency)}
        item={item}
        onRemove={
          item &&
          (() => {
            change.remove({
              name: item.name,
              body: t('removeBody'),
              request: () =>
                priceCardControllerRemoveAddOn({ client: api, path: { orgId, addOnId: item.id } }),
            });
          })
        }
        onSave={(body) =>
          change.save(
            () =>
              item
                ? priceCardControllerUpdateAddOn({
                    client: api,
                    path: { orgId, addOnId: item.id },
                    body,
                  })
                : priceCardControllerCreateAddOn({ client: api, path: { orgId }, body }),
            item ? t('saved') : t('added'),
          )
        }
      />
    </FormSheet>
  );
}
