import { ArrowLeft } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';
import { includesLine, roleCan, type BookingView } from '@mela/contracts';
import type { Metadata, Route } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { BookingAppointments } from '../../../../../components/bookings/booking-appointments';
import { BookingDetails } from '../../../../../components/bookings/booking-details';
import { BookingMoneyPanel } from '../../../../../components/bookings/booking-money';
import { BookingQuotePanel } from '../../../../../components/bookings/booking-quote-panel';
import type { Names } from '../../../../../components/bookings/booking-rows';
import { BookingSlotPanel } from '../../../../../components/bookings/booking-slot-panel';
import { STATUS_COLORS } from '../../../../../components/bookings/slot-styles';
import { getBooking, getBookingMoney } from '../../../../../lib/server/bookings';
import { getActiveMembership } from '../../../../../lib/server/session';
import { getVenueSetup } from '../../../../../lib/server/venue';
import { ButtonLink } from '../../../../../shared/button-link';
import { PageHeader } from '../../../../../shared/shell/page-header';
import { TextLink } from '../../../../../shared/text-link';

type BookingPageProps = { params: Promise<{ bookingId: string }> };

/** A booking with a function to work from (decision 680): held, confirmed or completed. */
const hasSheet = ({ status, slot }: BookingView) =>
  slot !== null && (status === 'HELD' || status === 'CONFIRMED' || status === 'COMPLETED');

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('bookings.list');

  return { title: `${t('title')} · Mela` };
}

/**
 * One family's booking (doc 22, P1d): where it stands and the next step, the family's details,
 * the slots they wait on, and their visits and tastings; once its hall is held, its money (P1f).
 * Phone first, one column.
 */
export default async function BookingPage({ params }: BookingPageProps) {
  const organization = await getActiveMembership();

  if (!organization || !includesLine(organization.offers, 'venue')) {
    notFound();
  }

  const { bookingId } = await params;
  const [t, booking, setup, money] = await Promise.all([
    getTranslations('bookings'),
    getBooking(organization.id, bookingId),
    getVenueSetup(organization.id),
    getBookingMoney(organization.id, bookingId),
  ]);

  if (!booking || !setup) {
    notFound();
  }

  const names: Names = {
    halls: Object.fromEntries(setup.halls.map(({ id, name }) => [id, name])),
    shifts: Object.fromEntries(setup.shifts.map(({ id, name }) => [id, name])),
  };
  const canWrite = roleCan(organization.role, 'write', 'Booking');
  const props = { organizationId: organization.id, booking, canWrite };

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <TextLink
        className="inline-flex items-center gap-1 self-start text-sm"
        href="/venue/bookings"
      >
        <ArrowLeft aria-hidden />
        {t('booking.back')}
      </TextLink>
      <PageHeader
        actions={
          <Chip color={STATUS_COLORS[booking.status]} variant="soft">
            {t(`status.${booking.status}`)}
          </Chip>
        }
        title={booking.familyName}
      />
      {hasSheet(booking) && (
        <ButtonLink href={`/venue/functions/${booking.id}` as Route} variant="secondary">
          {t('booking.sheet')}
        </ButtonLink>
      )}
      <BookingSlotPanel {...props} names={names} setup={setup} />
      <BookingQuotePanel {...props} setup={setup} />
      {money &&
        (money.payments.length > 0 ||
          (booking.status !== 'ENQUIRY' && booking.status !== 'CANCELLED')) && (
          <BookingMoneyPanel
            canSchedule={canWrite}
            canTake={roleCan(organization.role, 'write', 'Receipt')}
            familyName={booking.familyName}
            isCancelled={booking.status === 'CANCELLED'}
            isCompleted={booking.status === 'COMPLETED'}
            money={money}
            quotedTotalMinor={booking.totalMinor}
            path={{ orgId: organization.id, bookingId: booking.id }}
            terms={setup.terms}
            venueName={organization.name}
          />
        )}
      <BookingDetails {...props} names={names} />
      <BookingAppointments {...props} />
    </div>
  );
}
