'use client';

import { Calendar, CircleXmark, Hourglass, Persons } from '@gravity-ui/icons';
import { Button, Paragraph, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  bookingsControllerCancel,
  bookingsControllerChangeGuarantee,
  bookingsControllerRelease,
} from '@mela/api-client';
import { MAX_PLATES, toCurrencyCode, type BookingView, type VenueSetup } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { FormTextField } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { useVenueCall, VenueSheet } from '../../shared/forms/venue-sheet';

import { wordsFrom } from './booking-sheet';
import { HoldSheet } from './hold-sheet';

const PERCENT = 100;

export type AgreedActionsProps = {
  organizationId: string;
  booking: BookingView;
  setup: VenueSetup;
};

type Dialog = 'move' | 'plates' | 'release' | 'cancel' | null;

/**
 * What a manager does with a booking the family agreed (doc 22, P1g): move its date, change its
 * plate count, or cancel it by the terms the family agreed. A change that prices differently goes
 * to the family as a new quote, which they accept by code.
 */
export function AgreedActions({ organizationId, booking, setup }: AgreedActionsProps) {
  const t = useTranslations('bookings.changes');
  const call = useVenueCall();
  const [dialog, setDialog] = useState<Dialog>(null);
  const close = () => {
    setDialog(null);
  };
  const path = { orgId: organizationId, bookingId: booking.id };

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant="secondary"
        onPress={() => {
          setDialog('move');
        }}
      >
        <Calendar aria-hidden />
        {t('move')}
      </Button>
      <Button
        variant="secondary"
        onPress={() => {
          setDialog('plates');
        }}
      >
        <Persons aria-hidden />
        {t('plates')}
      </Button>
      {booking.status === 'HELD' && (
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
      {dialog === 'move' && (
        <HoldSheet
          booking={booking}
          organizationId={organizationId}
          setup={setup}
          onClose={close}
        />
      )}
      {dialog === 'plates' && (
        <PlatesSheet booking={booking} organizationId={organizationId} onClose={close} />
      )}
      {dialog === 'release' && (
        <ConfirmDialog
          body={t('releaseBody')}
          confirm={t('release')}
          title={t('releaseTitle')}
          onClose={close}
          onConfirm={() => call(() => bookingsControllerRelease({ client: browserApi, path }))}
        />
      )}
      {dialog === 'cancel' && (
        <ConfirmDialog
          body={t('cancelBody')}
          confirm={t('cancel')}
          status="danger"
          title={t('cancelTitle')}
          onClose={close}
          onConfirm={async () => {
            const failure = await call(() =>
              bookingsControllerCancel({ client: browserApi, path, body: { reason: '' } }),
            );

            if (!failure) {
              toast.success(t('cancelled'));
            }

            return failure;
          }}
        />
      )}
    </div>
  );
}

type PlatesSheetProps = { organizationId: string; booking: BookingView; onClose: () => void };

function PlatesSheet({ organizationId, booking, onClose }: PlatesSheetProps) {
  const t = useTranslations('bookings.changes');
  const call = useVenueCall();
  const form = useForm<{ plates: string }>({
    resolver: zodResolver(
      z.object({
        plates: z
          .string()
          .trim()
          .refine((value) => /^\d{1,4}$/.test(value) && Number(value) >= 1, t('platesInvalid'))
          .refine((value) => Number(value) <= MAX_PLATES, t('platesInvalid')),
      }),
    ),
    defaultValues: { plates: String(booking.quote?.plates ?? booking.guests ?? '') },
    mode: 'onTouched',
  });

  return (
    <VenueSheet
      form={form}
      isNew={false}
      send={({ plates }) =>
        call(() =>
          bookingsControllerChangeGuarantee({
            client: browserApi,
            path: { orgId: organizationId, bookingId: booking.id },
            body: { plates: Number(plates) },
          }),
        )
      }
      words={wordsFrom({
        editTitle: t('platesTitle'),
        save: t('platesSave'),
        saved: t('platesSaved'),
      })}
      onClose={onClose}
    >
      <FormTextField
        control={form.control}
        description={t('platesHint')}
        inputMode="numeric"
        label={t('platesLabel')}
        name="plates"
      />
    </VenueSheet>
  );
}

export type SettlementProps = { booking: BookingView; currency: string };

/** What a cancellation by the terms kept and refunded: a record, the venue pays any refund. */
export function Settlement({ booking, currency: code }: SettlementProps) {
  const t = useTranslations('bookings.changes');
  const settled = booking.cancellation;

  if (!settled) {
    return null;
  }

  const currency = toCurrencyCode(code);
  const price = (amountMinor: number) => formatMoney({ amountMinor, currency });

  return (
    <div className="flex flex-col gap-1 rounded-xl bg-default/50 p-3">
      <Paragraph size="sm">
        {t('kept', { kept: price(settled.keptMinor), share: settled.keepBp / PERCENT })}
      </Paragraph>
      <Paragraph className="font-medium" size="sm">
        {t('refund', { refund: price(settled.refundMinor) })}
      </Paragraph>
      {settled.unpaidMinor > 0 && (
        <Paragraph className="text-muted" size="sm">
          {t('unpaid', { unpaid: price(settled.unpaidMinor) })}
        </Paragraph>
      )}
      <Paragraph className="text-muted" size="xs">
        {t('refundIsYours')}
      </Paragraph>
    </div>
  );
}
