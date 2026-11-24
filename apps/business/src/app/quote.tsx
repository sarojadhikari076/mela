import { bookingQuotesControllerQuote } from '@mela/api-client';
import { quoteBody } from '@mela/contracts';
import { useToast } from '@mela/native/toast';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { bookingQuery, venueSetupQuery } from '../features/bookings/bookings-query';
import { QuoteForm } from '../features/bookings/quote-form';
import { useActiveOrganisation } from '../shared/organisations';
import { api } from '../shared/session';
import { SheetPage } from '../shared/sheet-page';
import { useVenueCall } from '../shared/venue-call';

/** A quote from the price card, for a held booking (decision 998): a page sheet. */
export default function QuoteRoute() {
  const t = useTranslations('bookings.quote');
  const router = useRouter();
  const { toast } = useToast();
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const { organisation } = useActiveOrganisation();
  const organizationId = organisation?.id ?? '';
  const enabled = organisation !== null;
  const booking = useQuery({ ...bookingQuery(organizationId, bookingId), enabled });
  const setup = useQuery({ ...venueSetupQuery(organizationId), enabled });
  const call = useVenueCall(organizationId);

  return (
    <SheetPage title={t('title')}>
      {booking.data && setup.data && (
        <QuoteForm
          booking={booking.data}
          onSend={async (values) => {
            const problem = await call(() =>
              bookingQuotesControllerQuote({
                client: api,
                path: { orgId: organizationId, bookingId },
                body: quoteBody(values),
              }),
            );

            if (problem === null) {
              toast.show({ variant: 'success', label: t('made') });
              router.back();
            }

            return problem;
          }}
          setup={setup.data}
        />
      )}
    </SheetPage>
  );
}
