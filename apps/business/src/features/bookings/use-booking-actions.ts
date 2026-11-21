import {
  bookingsControllerCancel,
  bookingsControllerLeaveWaitlist,
  bookingsControllerMarkAppointment,
  bookingsControllerRelease,
  bookingsControllerRemoveAppointment,
} from '@mela/api-client';
import type { BookingView } from '@mela/contracts';
import { openURL } from 'expo-linking';
import { useRouter } from 'expo-router';
import { Alert } from 'react-native';
import { useTranslations } from 'use-intl';

import { WEB_URL } from '../../lib/config';
import { familyWords } from '../../shared/family-words';
import { api } from '../../shared/session';
import { useSlotText, type Names } from '../../shared/slot-text';

import type { BookingActions } from './booking-actions';
import { usePaymentActions, useShareMessage } from './use-payment-actions';
import { useQuoteActions } from './use-quote-actions';
import { useVenueSteps } from './use-venue-steps';

/**
 * What a booking's screen does (decisions 997 and 998): sheets for holding, the quote, the
 * schedule, the details and visits, the phone's dialler for a call, sharing the quote, and the
 * steps that can't be undone after the system's yes, each saying it's done, or why not.
 */
export function useBookingActions(
  organizationId: string,
  booking: BookingView | undefined,
  names: Names,
  venueName: string,
): BookingActions {
  const t = useTranslations('bookings.booking');
  const changes = useTranslations('bookings.changes');
  const bookingId = booking?.id ?? '';
  const isAgreed = booking?.advanceMinor !== null && booking?.advanceMinor !== undefined;
  const kinds = useTranslations('bookings.appointmentKind');
  const { step, stepAfterYes } = useVenueSteps(organizationId);
  const quoteActions = useQuoteActions(organizationId, booking);
  const sheets = useBookingSheets(bookingId);
  const payments = usePaymentActions(organizationId, bookingId, venueName);
  const shareMessage = useShareMessage();
  const slotText = useSlotText(names);
  const path = { orgId: organizationId, bookingId };
  const keep = t('keep');

  return {
    ...quoteActions,
    ...sheets,
    ...payments,
    onShareFamilyPage: () => {
      // The family's page, in Nepali (doc 22, rule 5), opened with a code to their mobile.
      shareMessage(
        'share',
        familyWords('pageText', {
          family: booking?.familyName ?? '',
          venue: venueName,
          link: `${WEB_URL}/ne/f/${bookingId}`,
        }),
      );
    },
    onRelease: () => {
      const words = isAgreed ? changes : t;

      void stepAfterYes(
        { title: words('releaseTitle'), body: words('releaseBody'), yes: words('release') },
        () => bookingsControllerRelease({ client: api, path }),
        t('released'),
      );
    },
    onCancel: () => {
      void stepAfterYes(
        isAgreed
          ? {
              title: changes('cancelTitle'),
              body: changes('cancelBody'),
              yes: changes('cancel'),
              isDangerous: true,
            }
          : { title: t('cancelTitle'), body: t('cancelBody'), yes: t('cancel'), isDangerous: true },
        () => bookingsControllerCancel({ client: api, path, body: { reason: '' } }),
        isAgreed ? changes('cancelled') : t('cancelledToast'),
      );
    },
    onLeaveWaitlist: (entry) => {
      const slot = slotText(entry);

      void stepAfterYes(
        { title: t('waitlistRemove', { slot }), yes: t('remove'), isDangerous: true },
        () =>
          bookingsControllerLeaveWaitlist({ client: api, path: { ...path, entryId: entry.id } }),
        t('waitlistRemove', { slot }),
      );
    },
    onAppointment: (appointment) => {
      const kind = kinds(appointment.kind);
      const appointmentPath = { ...path, appointmentId: appointment.id };
      const isDone = appointment.doneAt !== null;

      Alert.alert(kind, undefined, [
        {
          text: isDone ? t('markNotDone') : t('markDone'),
          onPress: () => {
            void step(
              () =>
                bookingsControllerMarkAppointment({
                  client: api,
                  path: appointmentPath,
                  body: { done: !isDone },
                }),
              isDone ? t('markNotDone') : t('appointmentDone'),
            );
          },
        },
        {
          text: t('remove'),
          style: 'destructive',
          onPress: () => {
            void step(
              () => bookingsControllerRemoveAppointment({ client: api, path: appointmentPath }),
              t('appointmentRemove', { kind }),
            );
          },
        },
        { text: keep, style: 'cancel' },
      ]);
    },
  };
}

/** The booking's sheets, the phone's dialler and the dashboard's page for what isn't here yet. */
function useBookingSheets(
  bookingId: string,
): Pick<
  BookingActions,
  | 'onCall'
  | 'onHold'
  | 'onEditDetails'
  | 'onAddAppointment'
  | 'onRecordPayment'
  | 'onOpenSheet'
  | 'onMakeQuote'
  | 'onChangePlates'
  | 'onSchedule'
> {
  const router = useRouter();

  return {
    onCall: (phone) => {
      void openURL(`tel:${phone}`);
    },
    onHold: () => {
      router.push({ pathname: '/hold', params: { bookingId } });
    },
    onEditDetails: () => {
      router.push({ pathname: '/booking-details', params: { bookingId } });
    },
    onAddAppointment: () => {
      router.push({ pathname: '/appointment', params: { bookingId } });
    },
    onRecordPayment: () => {
      router.push({ pathname: '/payment', params: { bookingId } });
    },
    onOpenSheet: () => {
      router.push({ pathname: '/function/[id]', params: { id: bookingId } });
    },
    onMakeQuote: () => {
      router.push({ pathname: '/quote', params: { bookingId } });
    },
    onChangePlates: () => {
      router.push({ pathname: '/plates', params: { bookingId } });
    },
    onSchedule: () => {
      router.push({ pathname: '/schedule', params: { bookingId } });
    },
  };
}
