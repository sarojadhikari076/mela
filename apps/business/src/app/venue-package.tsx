import {
  priceCardControllerCreatePackage,
  priceCardControllerRemovePackage,
  priceCardControllerUpdatePackage,
} from '@mela/api-client';
import { toCurrencyCode } from '@mela/contracts';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useTranslations } from 'use-intl';

import { venueSetupQuery } from '../features/bookings/bookings-query';
import { PackageForm } from '../features/venue-setup/package-form';
import { useVenueChange } from '../features/venue-setup/use-venue-change';
import { useActiveOrganisation } from '../shared/organisations';
import { api } from '../shared/session';
import { SheetPage, SheetWaiting } from '../shared/sheet-page';

/** Settings › Halls and prices › a package, or a new one, as a page sheet (decision 1020). */
export default function VenuePackageRoute() {
  const t = useTranslations('venue.package');
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { organisation } = useActiveOrganisation();
  const orgId = organisation?.id ?? '';
  const setup = useQuery({ ...venueSetupQuery(orgId), enabled: organisation !== null });
  const change = useVenueChange(orgId);
  const item = setup.data?.packages.find((each) => each.id === id);

  if (setup.data === undefined || (id !== undefined && item === undefined)) {
    return <SheetWaiting />;
  }

  return (
    <SheetPage title={item ? t('editTitle') : t('addTitle')}>
      <PackageForm
        currency={toCurrencyCode(setup.data.currency)}
        isFirst={setup.data.packages.length === 0}
        item={item}
        onRemove={
          item &&
          (() => {
            change.remove({
              name: item.name,
              body: t('removeBody'),
              request: () =>
                priceCardControllerRemovePackage({
                  client: api,
                  path: { orgId, packageId: item.id },
                }),
            });
          })
        }
        onSave={(body) =>
          change.save(
            () =>
              item
                ? priceCardControllerUpdatePackage({
                    client: api,
                    path: { orgId, packageId: item.id },
                    body,
                  })
                : priceCardControllerCreatePackage({ client: api, path: { orgId }, body }),
            item ? t('saved') : t('added'),
          )
        }
      />
    </SheetPage>
  );
}
