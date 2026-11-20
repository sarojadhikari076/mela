'use client';

import { Pencil, TrashBin } from '@gravity-ui/icons';
import { Button, Paragraph } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { bookingsControllerChangeDetails, bookingsControllerLeaveWaitlist } from '@mela/api-client';
import { languageOf, type BookingView } from '@mela/contracts';
import { IconButton, StatusChip } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { whenInNepal } from '../../lib/booking-format';
import { browserApi } from '../../lib/browser/browser-api';
import { useVenueCall, VenueSheet } from '../../shared/forms/venue-sheet';
import { Panel } from '../../shared/panel';

import { useSlotText, type Names } from './booking-rows';
import { wordsFrom } from './booking-sheet';
import {
  EnquiryFields,
  enquiryFormSchema,
  enquiryValuesOf,
  familyBody,
  type EnquiryValues,
} from './enquiry-fields';
import { FamilyPageShare } from './family-page-share';

/** The family's own page (P2a), for a booking they can open; null for an enquiry. */
export type FamilyPageLink = { link: string; venue: string };

export type BookingDetailsProps = {
  organizationId: string;
  booking: BookingView;
  names: Names;
  canWrite: boolean;
  familyPage: FamilyPageLink | null;
};

/**
 * The family and what they asked for (doc 22, P1d): name, a number to tap and call, occasion,
 * guests and notes, changed in one sheet; and the slots they wait on, with "free now" once one is.
 */
export function BookingDetails({
  organizationId,
  booking,
  names,
  canWrite,
  familyPage,
}: BookingDetailsProps) {
  const t = useTranslations('bookings');
  const language = languageOf(useLocale());
  const [isEditing, setEditing] = useState(false);
  const isOpen = booking.status !== 'COMPLETED' && booking.status !== 'CANCELLED';
  const path = { orgId: organizationId, bookingId: booking.id };

  return (
    <>
      <Panel
        action={
          canWrite &&
          isOpen && (
            <Button
              size="sm"
              variant="secondary"
              onPress={() => {
                setEditing(true);
              }}
            >
              <Pencil aria-hidden />
              {t('booking.edit')}
            </Button>
          )
        }
        title={t('booking.details')}
      >
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-muted">{t('booking.phone')}</dt>
          <dd>
            {booking.phone ? (
              <a
                className="text-accent underline-offset-2 hover:underline"
                href={`tel:${booking.phone}`}
              >
                {booking.phone}
              </a>
            ) : (
              t('booking.noPhone')
            )}
          </dd>
          <dt className="text-muted">{t('enquiry.occasion')}</dt>
          <dd>
            {t(`occasion.${booking.occasion}`)} ·{' '}
            {booking.guests === null
              ? t('booking.noGuests')
              : t('booking.guests', { count: booking.guests })}
          </dd>
          <dt className="text-muted">{t('booking.notes')}</dt>
          <dd className="whitespace-pre-line">{booking.notes || '—'}</dd>
          {familyPage && (
            <>
              <dt className="text-muted">{t('booking.familyPage')}</dt>
              <dd className="flex flex-col items-start gap-1">
                {booking.phone ? (
                  <>
                    <FamilyPageShare
                      family={booking.familyName}
                      link={familyPage.link}
                      venue={familyPage.venue}
                    />
                    <span className="text-xs text-muted">{t('booking.familyPageHint')}</span>
                  </>
                ) : (
                  t('booking.familyPageNoPhone')
                )}
              </dd>
            </>
          )}
        </dl>
        <Paragraph className="mt-3 text-muted" size="xs">
          {t('booking.loggedOn', {
            when: whenInNepal(booking.createdAt, language),
            source: t(`source.${booking.source}`),
          })}
        </Paragraph>
      </Panel>
      {booking.waitlist.length > 0 && (
        <WaitlistPanel booking={booking} canChange={canWrite && isOpen} names={names} path={path} />
      )}
      {isEditing && (
        <DetailsSheet
          booking={booking}
          path={path}
          onClose={() => {
            setEditing(false);
          }}
        />
      )}
    </>
  );
}

type BookingPath = { orgId: string; bookingId: string };

type WaitlistPanelProps = {
  booking: BookingView;
  names: Names;
  path: BookingPath;
  canChange: boolean;
};

/** The slots this family waits on, each "free now" once it frees, so the manager calls them. */
function WaitlistPanel({ booking, names, path, canChange }: WaitlistPanelProps) {
  const t = useTranslations('bookings');
  const call = useVenueCall();
  const slotText = useSlotText(names);

  return (
    <Panel title={t('booking.waitlist')}>
      <ul className="flex flex-col divide-y divide-separator">
        {booking.waitlist.map((entry) => (
          <li key={entry.id} className="flex items-center gap-2 py-2">
            <span className="grow text-sm">{slotText(entry)}</span>
            {entry.freedAt && <StatusChip tone="live">{t('booking.waitlistFreed')}</StatusChip>}
            {canChange && (
              <IconButton
                icon={TrashBin}
                label={t('booking.waitlistRemove', { slot: slotText(entry) })}
                size="sm"
                variant="ghost"
                onPress={() =>
                  void call(() =>
                    bookingsControllerLeaveWaitlist({
                      client: browserApi,
                      path: { ...path, entryId: entry.id },
                    }),
                  )
                }
              />
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

type DetailsSheetProps = { booking: BookingView; path: BookingPath; onClose: () => void };

function DetailsSheet({ booking, path, onClose }: DetailsSheetProps) {
  const t = useTranslations('bookings');
  const enquiryWords = useTranslations('bookings.enquiry');
  const call = useVenueCall();
  const form = useForm<EnquiryValues>({
    resolver: zodResolver(enquiryFormSchema(enquiryWords)),
    defaultValues: enquiryValuesOf(booking),
    mode: 'onTouched',
  });

  return (
    <VenueSheet
      form={form}
      isNew={false}
      send={(values) =>
        call(() =>
          bookingsControllerChangeDetails({ client: browserApi, path, body: familyBody(values) }),
        )
      }
      words={wordsFrom({
        editTitle: t('booking.editTitle'),
        save: t('booking.save'),
        saved: t('booking.saved'),
      })}
      onClose={onClose}
    >
      <EnquiryFields control={form.control} withSource={false} />
    </VenueSheet>
  );
}
