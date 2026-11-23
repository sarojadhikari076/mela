import { priceCardControllerSetTerms } from '@mela/api-client';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'use-intl';

import { venueSetupQuery } from '../features/bookings/bookings-query';
import { TermsForm } from '../features/venue-setup/terms-form';
import { useVenueChange } from '../features/venue-setup/use-venue-change';
import { useActiveOrganisation } from '../shared/organisations';
import { api } from '../shared/session';
import { SheetPage, SheetWaiting } from '../shared/sheet-page';

/** Settings › Halls and prices › Booking terms, as a page sheet (decision 1020). */
export default function VenueTermsRoute() {
  const t = useTranslations('venue.terms');
  const { organisation } = useActiveOrganisation();
  const orgId = organisation?.id ?? '';
  const setup = useQuery({ ...venueSetupQuery(orgId), enabled: organisation !== null });
  const change = useVenueChange(orgId);

  if (setup.data === undefined) {
    return <SheetWaiting />;
  }

  return (
    <SheetPage title={t('title')}>
      <TermsForm
        onSave={(body) =>
          change.save(
            () => priceCardControllerSetTerms({ client: api, path: { orgId }, body }),
            t('saved'),
          )
        }
        terms={setup.data.terms}
      />
    </SheetPage>
  );
}
