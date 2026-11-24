import {
  listPlatformVendorInterestQuerySchema,
  VENDOR_AREAS,
  type VendorInterestCounts,
} from '@mela/contracts';
import { formatDateIn } from '@mela/i18n';
import type { Metadata } from 'next';

import { VendorInterestTable } from '../../../../components/platform/vendor-interest-table';
import { VENDOR_AREA_LABELS, VENDOR_CATEGORY_LABELS } from '../../../../lib/labels/platform-labels';
import { readListParams, type ListQuery } from '../../../../lib/list-params';
import { getPlatformVendorInterest } from '../../../../lib/server/platform';
import { ListScope } from '../../../../shared/data/list-scope';
import { ListToolbar } from '../../../../shared/data/list-toolbar';
import { PageHeader } from '../../../../shared/shell/page-header';
import { ListTemplate } from '../../../../shared/templates/list-template';

export const metadata: Metadata = { title: 'Vendor waitlist · Platform · Mela' };

export type PlatformVendorsPageProps = { searchParams: Promise<ListQuery> };

/** "Photo and video · 12, 9 in the Valley": each service's count, where staff choose it. */
function categoryOptions({ byCategory }: VendorInterestCounts) {
  return byCategory.map(({ category, total, inValley }) => ({
    value: category,
    label: `${VENDOR_CATEGORY_LABELS[category]} · ${String(total)}, ${String(inValley)} in the Valley`,
  }));
}

/**
 * The vendor waitlist (decision 1104): vendors who asked to hear when Mela opens to them, from the
 * storefront's `/vendors` page or a visit. Each service's count is its density, which the Valley's
 * opening waits on (decision 1090): 25 verified vendors in each launch category.
 */
export default async function PlatformVendorsPage({ searchParams }: PlatformVendorsPageProps) {
  const query = readListParams(listPlatformVendorInterestQuerySchema, await searchParams);
  const page = await getPlatformVendorInterest(query);
  const { total } = page.counts;

  return (
    <ListTemplate>
      <PageHeader
        description={`${String(total)} ${total === 1 ? 'vendor has' : 'vendors have'} joined from the vendor page and visits. The Offers filter counts each service, and how many are in the Valley.`}
        title="Vendor waitlist"
      />
      <ListScope>
        <ListToolbar
          filters={[
            {
              param: 'category',
              label: 'Offers',
              allLabel: 'Every service',
              options: categoryOptions(page.counts),
            },
            {
              param: 'area',
              label: 'Based in',
              allLabel: 'Anywhere',
              options: VENDOR_AREAS.map((area) => ({
                value: area,
                label: VENDOR_AREA_LABELS[area],
              })),
            },
          ]}
        />
        <VendorInterestTable
          page={{
            ...page,
            items: page.items.map((vendor) => ({
              ...vendor,
              when: formatDateIn(vendor.createdAt, { language: 'en' }),
            })),
          }}
        />
      </ListScope>
    </ListTemplate>
  );
}
