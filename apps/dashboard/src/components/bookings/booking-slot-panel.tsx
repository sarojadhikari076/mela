'use client';

import { Calendar, CircleXmark, Hourglass } from '@gravity-ui/icons';
import { Button, Paragraph, toast } from '@heroui/react';
import { bookingsControllerCancel, bookingsControllerRelease } from '@mela/api-client';
import { languageOf, type BookingView, type VenueSetup } from '@mela/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { whenInNepal } from '../../lib/booking-format';
import { browserApi } from '../../lib/browser/browser-api';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { useVenueCall } from '../../shared/forms/venue-sheet';
import { Panel } from '../../shared/panel';

import { AgreedActions, Settlement } from './agreed-actions';
import { useSlotText, type Names } from './booking-rows';
import { HoldSheet } from './hold-sheet';
import { STANDING } from './slot-styles';

export type BookingSlotPanelProps = {
  organizationId: string;
  booking: BookingView;
  setup: VenueSetup;
  names: Names;
  canWrite: boolean;
};

/**
 * Where the booking stands (doc 22, P1d): its hall, shift and day, how long a hold lasts, and the
 * steps a manager takes from here: hold, move, release or cancel. Confirming comes with the quote
 * and the advance (P1e, P1f); cancelling a confirmed booking by its terms with P1g.
 */
/**
 * Which steps the panel offers: holding for an enquiry or a hold not yet agreed, and changes for a
 * booking the family agreed that still stands. A hold past its time is free for anyone, even
 * before the sweep reaches it, so it offers neither until held again.
 */
function actionsFor(booking: BookingView, canWrite: boolean) {
  const isAgreed = booking.advanceMinor !== null;
  const isLive =
    booking.status === 'CONFIRMED' ||
    (booking.status === 'HELD' &&
      booking.heldUntil !== null &&
      new Date(booking.heldUntil) > new Date());

  return {
    canHold: canWrite && (booking.status === 'ENQUIRY' || (booking.status === 'HELD' && !isAgreed)),
    canChange: canWrite && isAgreed && isLive,
  };
}

export function BookingSlotPanel({
  organizationId,
  booking,
  setup,
  names,
  canWrite,
}: BookingSlotPanelProps) {
  const t = useTranslations('bookings.booking');
  const slotText = useSlotText(names);
  const { canHold, canChange } = actionsFor(booking, canWrite);

  return (
    <Panel title={t('slot')}>
      <div className="flex flex-col gap-3">
        <Paragraph className="font-medium">
          {booking.slot && !STANDING.includes(booking.status)
            ? t('askedFor', { slot: slotText(booking.slot) })
            : booking.slot
              ? slotText(booking.slot)
              : t('noSlot')}
        </Paragraph>
        <SlotLines booking={booking} currency={setup.currency} />
        {canHold && <SlotActions booking={booking} organizationId={organizationId} setup={setup} />}
        {canChange && (
          <AgreedActions booking={booking} organizationId={organizationId} setup={setup} />
        )}
      </div>
    </Panel>
  );
}

type SlotLinesProps = { booking: BookingView; currency: string };

/** How long a hold lasts, when one lapsed, or when and why it was cancelled. */
function SlotLines({ booking, currency }: SlotLinesProps) {
  const t = useTranslations('bookings.booking');
  const language = languageOf(useLocale());
  const when = (value: string) => whenInNepal(value, language);
  const lapsed = booking.status === 'ENQUIRY' ? booking.lapsedAt : null;

  return (
    <>
      {booking.heldUntil && (
        <Paragraph className="text-muted" size="sm">
          {t('heldUntil', { until: when(booking.heldUntil) })}
        </Paragraph>
      )}
      {lapsed && (
        <Paragraph className="text-warning" size="sm">
          {t('lapsed', { when: when(lapsed) })}
        </Paragraph>
      )}
      {booking.cancelledAt && (
        <Paragraph className="text-muted" size="sm">
          {t('cancelled', { when: when(booking.cancelledAt) })}
          {booking.cancelReason && ` ${t('cancelReason', { reason: booking.cancelReason })}`}
        </Paragraph>
      )}
      {booking.cancellation && <Settlement booking={booking} currency={currency} />}
    </>
  );
}

type SlotActionsProps = { organizationId: string; booking: BookingView; setup: VenueSetup };

type Dialog = 'hold' | 'release' | 'cancel' | null;

function SlotActions({ organizationId, booking, setup }: SlotActionsProps) {
  const t = useTranslations('bookings.booking');
  const call = useVenueCall();
  const [dialog, setDialog] = useState<Dialog>(null);
  const close = () => {
    setDialog(null);
  };
  const path = { orgId: organizationId, bookingId: booking.id };
  const isHeld = booking.status === 'HELD';
  /** Sends the step, and says so once it has gone. */
  const confirmWith = (request: Parameters<typeof call>[0], done: string) => async () => {
    const failure = await call(request);

    if (!failure) {
      toast.success(done);
    }

    return failure;
  };

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        onPress={() => {
          setDialog('hold');
        }}
      >
        <Calendar aria-hidden />
        {t(isHeld ? 'move' : 'hold')}
      </Button>
      {isHeld && (
        <Button
          variant="secondary"
          onPress={() => {
            setDialog('release');
          }}
        >
          <Hourglass aria-hidden />
          {t('release')}
        </Button>
      )}
      <Button
        variant="ghost"
        onPress={() => {
          setDialog('cancel');
        }}
      >
        <CircleXmark aria-hidden />
        {t('cancel')}
      </Button>
      {dialog === 'hold' && (
        <HoldSheet
          booking={booking}
          organizationId={organizationId}
          setup={setup}
          onClose={close}
        />
      )}
      {dialog === 'release' && (
        <ConfirmDialog
          body={t('releaseBody')}
          confirm={t('release')}
          title={t('releaseTitle')}
          onClose={close}
          onConfirm={confirmWith(
            () => bookingsControllerRelease({ client: browserApi, path }),
            t('released'),
          )}
        />
      )}
      {dialog === 'cancel' && (
        <ConfirmDialog
          body={t('cancelBody')}
          confirm={t('cancel')}
          status="danger"
          title={t('cancelTitle')}
          onClose={close}
          onConfirm={confirmWith(
            () => bookingsControllerCancel({ client: browserApi, path, body: { reason: '' } }),
            t('cancelledToast'),
          )}
        />
      )}
    </div>
  );
}
