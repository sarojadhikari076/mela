import {
  priceCardControllerRemoveAddOn,
  priceCardControllerRemovePackage,
  priceCardControllerRemovePeakPrice,
  venueControllerRemoveHall,
  venueControllerRemoveShift,
} from '@mela/api-client';
import { confirm } from '@mela/native/action-menu';
import { useToast } from '@mela/native/toast';
import { useTranslations } from 'use-intl';

import { api } from '../../shared/session';
import { useVenueCall } from '../../shared/venue-call';

import type { RemovedItem, VenuePart } from './venue-setup-screen';

type Request = Parameters<ReturnType<typeof useVenueCall>>[0];

/** Each part's removal, as its own sheet sends it. */
const REMOVALS = {
  hall: (orgId, id) => venueControllerRemoveHall({ client: api, path: { orgId, hallId: id } }),
  shift: (orgId, id) => venueControllerRemoveShift({ client: api, path: { orgId, shiftId: id } }),
  package: (orgId, id) =>
    priceCardControllerRemovePackage({ client: api, path: { orgId, packageId: id } }),
  addOn: (orgId, id) =>
    priceCardControllerRemoveAddOn({ client: api, path: { orgId, addOnId: id } }),
  peak: (orgId, id) =>
    priceCardControllerRemovePeakPrice({ client: api, path: { orgId, peakPriceId: id } }),
} as const satisfies Record<VenuePart, (orgId: string, id: string) => ReturnType<Request>>;

/**
 * Removing a hall, shift, package, add-on or peak price from its row's menu (decision 1082): asked
 * first with the same words as its sheet, then the venue is read again and a toast says so. Unlike
 * the sheet's, it leaves the list where it is.
 */
export function useVenueRemove(organizationId: string) {
  const t = useTranslations('venue.items');
  const words = useTranslations('venueApp');
  const call = useVenueCall(organizationId);
  const { toast } = useToast();

  return (part: VenuePart, item: RemovedItem, body: string) => {
    confirm({
      title: t('removeTitle', { name: item.name }),
      message: body,
      yes: t('confirmRemove'),
      no: words('keep'),
      onYes: () => {
        void call(() => REMOVALS[part](organizationId, item.id)).then((problem) => {
          toast.show(
            problem === null
              ? { variant: 'success', label: words('removed', { name: item.name }) }
              : { variant: 'danger', label: problem },
          );
        });
      },
    });
  };
}
