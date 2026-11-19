'use client';

import { Flame, Gift, Tag } from '@gravity-ui/icons';
import {
  priceCardControllerRemoveAddOn,
  priceCardControllerRemovePackage,
  priceCardControllerRemovePeakPrice,
} from '@mela/api-client';
import { toCurrencyCode, type VenueSetup } from '@mela/contracts';
import { useTranslations } from 'next-intl';

import { browserApi } from '../../lib/browser/browser-api';
import { useVenueCall } from '../../shared/forms/venue-sheet';

import { AddOnSheet } from './add-on-sheet';
import { PackageSheet } from './package-sheet';
import { PeakPriceSheet } from './peak-price-sheet';
import { usePriceDetails } from './price-details';
import { VenueItems } from './venue-items';

export type PricesTabProps = {
  organizationId: string;
  setup: VenueSetup;
  canEdit: boolean;
};

/**
 * The price card (doc 22): per-plate packages and their menus, what is sold beside them, and
 * when prices rise. What a quote will be priced from (P1e), all in, with VAT inside (decision 664).
 */
export function PricesTab({ organizationId, setup, canEdit }: PricesTabProps) {
  const t = useTranslations('venue');
  const call = useVenueCall();
  const currency = toCurrencyCode(setup.currency);
  const { packageDetail, addOnDetail, peakDetail } = usePriceDetails(currency);
  const path = { orgId: organizationId };

  return (
    <div className="flex flex-col gap-6">
      <VenueItems
        addLabel={t('package.add')}
        canEdit={canEdit}
        description={t('package.description')}
        detail={packageDetail}
        emptyHint={t('package.emptyHint')}
        emptyTitle={t('package.empty')}
        icon={Tag}
        items={setup.packages}
        removeBody={t('package.removeBody')}
        sheet={(item, close) => (
          <PackageSheet
            currency={currency}
            isFirst={setup.packages.length === 0}
            item={item}
            organizationId={organizationId}
            onClose={close}
          />
        )}
        title={t('package.title')}
        onRemove={({ id }) =>
          call(() =>
            priceCardControllerRemovePackage({
              client: browserApi,
              path: { ...path, packageId: id },
            }),
          )
        }
      />
      <VenueItems
        addLabel={t('addOn.add')}
        canEdit={canEdit}
        description={t('addOn.description')}
        detail={addOnDetail}
        emptyHint={t('addOn.emptyHint')}
        emptyTitle={t('addOn.empty')}
        icon={Gift}
        items={setup.addOns}
        removeBody={t('addOn.removeBody')}
        sheet={(item, close) => (
          <AddOnSheet
            currency={currency}
            item={item}
            organizationId={organizationId}
            onClose={close}
          />
        )}
        title={t('addOn.title')}
        onRemove={({ id }) =>
          call(() =>
            priceCardControllerRemoveAddOn({ client: browserApi, path: { ...path, addOnId: id } }),
          )
        }
      />
      <VenueItems
        addLabel={t('peak.add')}
        canEdit={canEdit}
        description={t('peak.description')}
        detail={peakDetail}
        emptyHint={t('peak.emptyHint')}
        emptyTitle={t('peak.empty')}
        icon={Flame}
        items={setup.peakPrices}
        removeBody={t('peak.removeBody')}
        sheet={(item, close) => (
          <PeakPriceSheet item={item} organizationId={organizationId} onClose={close} />
        )}
        title={t('peak.title')}
        onRemove={({ id }) =>
          call(() =>
            priceCardControllerRemovePeakPrice({
              client: browserApi,
              path: { ...path, peakPriceId: id },
            }),
          )
        }
      />
    </div>
  );
}
