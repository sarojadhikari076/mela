import {
  bookingQuotesControllerAcceptInPerson,
  bookingQuotesControllerText,
} from '@mela/api-client';
import type { BookingView } from '@mela/contracts';
import { openURL } from 'expo-linking';
import { useToast } from 'heroui-native';
import { Share } from 'react-native';
import { useTranslations } from 'use-intl';

import { familyWords } from '../../shared/family-words';
import { api } from '../../shared/session';

import type { BookingActions, QuoteChannel } from './booking-actions';
import { useVenueSteps } from './use-venue-steps';

/** Where WhatsApp and Viber take a message to forward, as their own apps' links. */
const SHARE_LINKS = {
  whatsapp: { app: 'WhatsApp', link: (text: string) => `whatsapp://send?text=${text}` },
  viber: { app: 'Viber', link: (text: string) => `viber://forward?text=${text}` },
} as const;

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
  const { toast } = useToast();
  const { step, stepAfterYes } = useVenueSteps(organizationId);
  const path = { orgId: organizationId, bookingId: booking?.id ?? '' };
  const family = booking?.familyName ?? '';

  return {
    onShareQuote: (channel: QuoteChannel) => {
      if (channel === 'sms') {
        void step(() => bookingQuotesControllerText({ client: api, path }), t('textedToast'));
        return;
      }

      const message = familyWords('quoteText', { family, link: booking?.quote?.link ?? '' });

      if (channel === 'share') {
        void Share.share({ message }).catch(() => undefined);
        return;
      }

      const { app, link } = SHARE_LINKS[channel];

      openURL(link(encodeURIComponent(message))).catch(() => {
        toast.show({ variant: 'warning', label: t('noApp', { app }) });
      });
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
