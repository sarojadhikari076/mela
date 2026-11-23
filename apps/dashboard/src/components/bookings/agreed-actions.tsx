'use client';

import { Calendar, CircleXmark, Hourglass, Persons } from '@gravity-ui/icons';
import { Button, Input, Label, Paragraph, TextField, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  bookingsControllerCancel,
  bookingsControllerCancellationPreview,
  bookingsControllerChangeGuarantee,
  bookingsControllerRelease,
} from '@mela/api-client';
import {
  CANCEL_REASON_MAX_LENGTH,
  cancellationPreviewSchema,
  DEFAULT_CURRENCY,
  MAX_PLATES,
  toCurrencyCode,
  type BookingView,
  type VenueSetup,
} from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { ConfirmSheet, FormTextField, Problem } from '@mela/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { useVenueCall, VenueSheet } from '../../shared/forms/venue-sheet';

import { BASIS_POINTS_IN_PERCENT } from './booking-cancelled';
import { wordsFrom } from './booking-sheet';
import { HoldSheet } from './hold-sheet';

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
        variant="tertiary"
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
        <CancelByTerms booking={booking} organizationId={organizationId} onClose={close} />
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

type CancelByTermsProps = { organizationId: string; booking: BookingView; onClose: () => void };

/**
 * Cancelling a booking the family agreed (decision 1063): what its terms keep and refund of the
 * money seen, worked out by the server as the cancellation will record it, shown before staff
 * agree, and why, which goes on the booking.
 */
function CancelByTerms({ organizationId, booking, onClose }: CancelByTermsProps) {
  const t = useTranslations('bookings.changes');
  const words = useTranslations('bookings.settlement');
  const call = useVenueCall();
  const [reason, setReason] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const path = { orgId: organizationId, bookingId: booking.id };
  const preview = useQuery({
    queryKey: ['booking-cancellation', organizationId, booking.id],
    queryFn: async () =>
      cancellationPreviewSchema.parse(
        (
          await bookingsControllerCancellationPreview({
            client: browserApi,
            path,
            throwOnError: true,
          })
        ).data,
      ),
  });
  const settled = preview.data?.settlement ?? null;
  const currency = toCurrencyCode(booking.quote?.currency ?? DEFAULT_CURRENCY);
  const price = (amountMinor: number) => formatMoney({ amountMinor, currency });

  return (
    <ConfirmSheet
      cancel={t('cancelKeep')}
      confirm={t('cancel')}
      isPending={isBusy}
      status="danger"
      title={t('cancelTitle')}
      onClose={onClose}
      onConfirm={() => {
        setIsBusy(true);
        setProblem(null);
        void call(() =>
          bookingsControllerCancel({ client: browserApi, path, body: { reason: reason.trim() } }),
        ).then((failure) => {
          setIsBusy(false);

          if (failure) {
            setProblem(failure);
            return;
          }

          toast.success(t('cancelled'));
          onClose();
        });
      }}
    >
      <Paragraph size="sm">{t('cancelBody')}</Paragraph>
      {settled && (
        <dl className="flex flex-col gap-1 text-sm">
          <div className="flex items-baseline justify-between gap-3">
            <dt>
              {words('kept')}{' '}
              <span className="text-muted">
                ({words('share', { share: settled.keepBp / BASIS_POINTS_IN_PERCENT })})
              </span>
            </dt>
            <dd className="tabular-nums">{price(settled.keptMinor)}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-3 font-semibold">
            <dt>{words('refund')}</dt>
            <dd className="tabular-nums">{price(settled.refundMinor)}</dd>
          </div>
          {settled.unpaidMinor > 0 && (
            <dd className="text-xs text-muted">
              {words('unpaid', { unpaid: price(settled.unpaidMinor) })}
            </dd>
          )}
        </dl>
      )}
      <TextField fullWidth value={reason} onChange={setReason}>
        <Label>{t('cancelReason')}</Label>
        <Input maxLength={CANCEL_REASON_MAX_LENGTH} />
      </TextField>
      {problem && <Problem message={problem} />}
    </ConfirmSheet>
  );
}
