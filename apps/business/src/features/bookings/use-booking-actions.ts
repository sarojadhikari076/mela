import {
  bookingsControllerCancel,
  bookingsControllerLeaveWaitlist,
  bookingsControllerMarkAppointment,
  bookingsControllerRelease,
  bookingsControllerRemoveAppointment,
} from '@mela/api-client';
import { openURL } from 'expo-linking';
import { useRouter } from 'expo-router';
import { useToast } from 'heroui-native';
import { Alert } from 'react-native';
import { useTranslations } from 'use-intl';

import { DASHBOARD_URL } from '../../lib/config';
import { api } from '../../shared/session';
import { useSlotText, type Names } from '../../shared/slot-text';
import { useVenueCall } from '../../shared/venue-call';

import type { BookingActions } from './booking-actions';

type Question = { title: string; body?: string; yes: string; isDangerous?: boolean };

/** The system's own yes or no, which a step that can't be undone asks first. */
function ask({ title, body, yes, isDangerous = false }: Question, keep: string): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(title, body, [
      {
        text: keep,
        style: 'cancel',
        onPress: () => {
          resolve(false);
        },
      },
      {
        text: yes,
        style: isDangerous ? 'destructive' : 'default',
        onPress: () => {
          resolve(true);
        },
      },
    ]);
  });
}

type Request = Parameters<ReturnType<typeof useVenueCall>>[0];

/**
 * What a booking's screen does (decision 997): sheets for holding, the details and visits, the
 * phone's dialler for a call, and the steps that can't be undone after the system's yes, each
 * saying it's done, or why not, as a toast.
 */
export function useBookingActions(
  organizationId: string,
  bookingId: string,
  names: Names,
): BookingActions {
  const t = useTranslations('bookings.booking');
  const kinds = useTranslations('bookings.appointmentKind');
  const router = useRouter();
  const { toast } = useToast();
  const call = useVenueCall(organizationId);
  const slotText = useSlotText(names);
  const path = { orgId: organizationId, bookingId };
  const keep = t('keep');

  async function step(request: Request, done: string) {
    const problem = await call(request);

    toast.show(
      problem === null
        ? { variant: 'success', label: done }
        : { variant: 'danger', label: problem },
    );
  }

  async function stepAfterYes(question: Question, request: Request, done: string) {
    if (await ask(question, keep)) {
      await step(request, done);
    }
  }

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
    onOpenDashboard: () => {
      void openURL(`${DASHBOARD_URL}/venue/bookings/${bookingId}`);
    },
    onRelease: () => {
      void stepAfterYes(
        { title: t('releaseTitle'), body: t('releaseBody'), yes: t('release') },
        () => bookingsControllerRelease({ client: api, path }),
        t('released'),
      );
    },
    onCancel: () => {
      void stepAfterYes(
        { title: t('cancelTitle'), body: t('cancelBody'), yes: t('cancel'), isDangerous: true },
        () => bookingsControllerCancel({ client: api, path, body: { reason: '' } }),
        t('cancelledToast'),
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
