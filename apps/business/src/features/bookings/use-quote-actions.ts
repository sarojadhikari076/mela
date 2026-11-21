import {
  bookingQuotesControllerAcceptInPerson,
  bookingQuotesControllerText,
} from '@mela/api-client';
import type { BookingView } from '@mela/contracts';
import { useTranslations } from 'use-intl';

import { familyWords } from '../../shared/family-words';
import { api } from '../../shared/session';

import type { BookingActions, QuoteChannel } from './booking-actions';
import { useShareMessage } from './use-payment-actions';
import { useVenueSteps } from './use-venue-steps';

/**
 * How a quote reaches the family (doc 22's sixth rule; decision 998): texted from Mela, which
 * costs the venue an SMS, or shared from the manager's own phone into WhatsApp, Viber or anything
 * the share sheet offers, which costs nothing. The message is Nepali whatever the app's language,
 * as the family reads it (decision 912). Or the family agreed in person, which staff record.
 */
export function useQuoteActions(
  organizationId: string,
  booking: BookingView | undefined,
): Pick<BookingActions, 'onShareQuote' | 'onAcceptInPerson'> {
  const t = useTranslations('bookings.quote');
  const shareMessage = useShareMessage();
  const { step, stepAfterYes } = useVenueSteps(organizationId);
  const path = { orgId: organizationId, bookingId: booking?.id ?? '' };
  const family = booking?.familyName ?? '';

  return {
    onShareQuote: (channel: QuoteChannel) => {
      if (channel === 'sms') {
        void step(() => bookingQuotesControllerText({ client: api, path }), t('textedToast'));
        return;
      }

      shareMessage(channel, familyWords('quoteText', { family, link: booking?.quote?.link ?? '' }));
    },
    onAcceptInPerson: () => {
      void stepAfterYes(
        {
          title: t('inPersonTitle', { family }),
          body: t('inPersonBody'),
          yes: t('inPersonConfirm'),
        },
        () => bookingQuotesControllerAcceptInPerson({ client: api, path }),
        t('inPersonDone'),
      );
    },
  };
}
