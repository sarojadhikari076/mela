import { ArrowLeft, FileText } from '@gravity-ui/icons';
import {
  includesLine,
  languageOf,
  roleCan,
  storefrontPath,
  type BookingMoney,
  type BookingView,
  type VenueSetup,
} from '@mela/contracts';
import { adDay, bsDate } from '@mela/i18n';
import { STATUS_TONES, StatusChip } from '@mela/ui';
import type { Metadata, Route } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';

import { BookingAppointments } from '../../../../../components/bookings/booking-appointments';
import {
  CancelledNotice,
  SettlementPanel,
} from '../../../../../components/bookings/booking-cancelled';
import { BookingDetails } from '../../../../../components/bookings/booking-details';
import { BookingGuests } from '../../../../../components/bookings/booking-guests';
import { BookingHeaderAction } from '../../../../../components/bookings/booking-header-action';
import { BookingMoneyPanel } from '../../../../../components/bookings/booking-money';
import { BookingQuotePanel } from '../../../../../components/bookings/booking-quote-panel';
import type { Names } from '../../../../../components/bookings/booking-rows';
import { BookingSlotPanel } from '../../../../../components/bookings/booking-slot-panel';
import { hasFunctionSheet, headerStepOf, type HeaderStep } from '../../../../../lib/booking-header';
import {
  getBooking,
  getBookingHeadcount,
  getBookingMoney,
} from '../../../../../lib/server/bookings';
import { getActiveMembership } from '../../../../../lib/server/session';
import { getVenueSetup } from '../../../../../lib/server/venue';
import { ButtonLink } from '../../../../../shared/button-link';
import { PageHeader } from '../../../../../shared/shell/page-header';
import { TextLink } from '../../../../../shared/text-link';

type BookingPageProps = { params: Promise<{ bookingId: string }> };

/** What a family can open on their own page (P2a): anything held for them, never an enquiry. */
const FAMILY_SEES = new Set<BookingView['status']>(['HELD', 'CONFIRMED', 'COMPLETED', 'CANCELLED']);

/**
 * The family's page, always in Nepali (doc 22, rule 5): their function in Mela on the storefront,
 * which has the booking's id (decision 1112), opened by their mobile (ADR 0015).
 */
const familyPageOf = (booking: BookingView, venue: string) =>
  FAMILY_SEES.has(booking.status)
    ? {
        link: `${process.env.WEB_URL ?? ''}${storefrontPath('ne', `/me/functions/${booking.id}`)}`,
        venue,
      }
    : null;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('bookings.list');

  return { title: `${t('title')} · Mela` };
}

/** "Pasni · 120 guests · Mangal Hall · Morning · 18 Poush 2083 (Sat 2 Jan)", under the name. */
async function factsOf(booking: BookingView, names: Names): Promise<string> {
  const [t, language] = await Promise.all([
    getTranslations('bookings'),
    getLocale().then(languageOf),
  ]);
  const { slot } = booking;

  return [
    t(`occasion.${booking.occasion}`),
    booking.guests === null ? null : t('booking.guests', { count: booking.guests }),
    slot
      ? `${names.halls[slot.hallId] ?? '—'} · ${names.shifts[slot.shiftId] ?? '—'} · ${bsDate(slot.date, language)} (${adDay(slot.date, language)})`
      : t('list.noSlot'),
  ]
    .filter(Boolean)
    .join(' · ');
}

type SharedProps = {
  organizationId: string;
  booking: BookingView;
  setup: VenueSetup;
  money: BookingMoney | null;
  step: HeaderStep;
};

/** The one step the booking is at, and its function sheet once it has a function. */
async function HeaderActions({ organizationId, booking, setup, money, step }: SharedProps) {
  const t = await getTranslations('bookings.booking');
  const sheet = hasFunctionSheet(booking);

  if (!step && !sheet) {
    return null;
  }

  return (
    <>
      {step && (
        <BookingHeaderAction
          booking={booking}
          organizationId={organizationId}
          payer={money?.instalments[0]?.payer ?? booking.familyName}
          setup={setup}
          step={step}
        />
      )}
      {sheet && (
        <ButtonLink href={`/venue/functions/${booking.id}` as Route} variant="secondary">
          <FileText aria-hidden />
          {t('sheet')}
        </ButtonLink>
      )}
    </>
  );
}

type MoneyRailProps = SharedProps & { canWrite: boolean; canTake: boolean; venueName: string };

/**
 * The money, first in the page so a phone reads it under the header, and a sticky column beside
 * the rest from 840px (decision 823). A cancelled booking settled by its terms shows the
 * settlement over what was paid; an enquiry with no money shows nothing.
 */
function MoneyRail({ organizationId, booking, setup, money, step, ...can }: MoneyRailProps) {
  const isCancelled = booking.status === 'CANCELLED';

  if (!money) {
    return null;
  }

  const settles = isCancelled && booking.cancellation !== null;
  const showsMoney = money.payments.length > 0 || (booking.status !== 'ENQUIRY' && !isCancelled);

  if (!settles && !showsMoney) {
    return null;
  }

  return (
    <aside className="flex min-w-0 flex-col gap-6 @expanded/page:sticky @expanded/page:top-0 @expanded/page:col-start-2 @expanded/page:row-start-1">
      {settles && (
        <SettlementPanel booking={booking} currency={money.currency} paidMinor={money.paidMinor} />
      )}
      {showsMoney && (
        <BookingMoneyPanel
          canSchedule={can.canWrite}
          canTake={can.canTake}
          familyName={booking.familyName}
          isCancelled={isCancelled}
          isCompleted={booking.status === 'COMPLETED'}
          isSettled={settles}
          money={money}
          path={{ orgId: organizationId, bookingId: booking.id }}
          quotedTotalMinor={booking.totalMinor}
          recordsHere={step !== 'record'}
          terms={setup.terms}
          venueName={can.venueName}
        />
      )}
    </aside>
  );
}

/**
 * One family's booking (doc 22, P1d; laid out in decision 823): its name and state, the facts of
 * the function and the one step it is at in the header; the money in a sticky rail beside the
 * quote, the slot, the details and the visits from 840px, and first under the header on a phone,
 * where money is the question. A cancelled booking leads with its cancellation, and its money
 * panel gives way to the settlement.
 */
export default async function BookingPage({ params }: BookingPageProps) {
  const organization = await getActiveMembership();

  if (!organization || !includesLine(organization.offers, 'venue')) {
    notFound();
  }

  const { bookingId } = await params;
  const [t, booking, setup, money, headcount] = await Promise.all([
    getTranslations('bookings'),
    getBooking(organization.id, bookingId),
    getVenueSetup(organization.id),
    getBookingMoney(organization.id, bookingId),
    getBookingHeadcount(organization.id, bookingId),
  ]);

  if (!booking || !setup) {
    notFound();
  }

  const names: Names = {
    halls: Object.fromEntries(setup.halls.map(({ id, name }) => [id, name])),
    shifts: Object.fromEntries(setup.shifts.map(({ id, name }) => [id, name])),
  };
  const canWrite = roleCan(organization.role, 'write', 'Booking');
  const canTake = roleCan(organization.role, 'write', 'Receipt');
  const step = headerStepOf(booking, { write: canWrite, take: canTake });
  const props = { organizationId: organization.id, booking, canWrite };
  const shared = { organizationId: organization.id, booking, setup, money, step };

  return (
    <div className="flex flex-col gap-6">
      <TextLink
        className="inline-flex items-center gap-1 self-start text-sm md:hidden"
        href="/venue/bookings"
      >
        <ArrowLeft aria-hidden />
        {t('booking.back')}
      </TextLink>
      <PageHeader
        actions={(step || hasFunctionSheet(booking)) && <HeaderActions {...shared} />}
        description={await factsOf(booking, names)}
        status={
          <StatusChip tone={STATUS_TONES.booking[booking.status]}>
            {t(`status.${booking.status}`)}
          </StatusChip>
        }
        title={booking.familyName}
      />
      <div className="grid items-start gap-6 @expanded/page:grid-cols-[minmax(0,1fr)_22.5rem]">
        <MoneyRail
          {...shared}
          canTake={canTake}
          canWrite={canWrite}
          venueName={organization.name}
        />
        <div className="flex min-w-0 flex-col gap-6 @expanded/page:col-start-1 @expanded/page:row-start-1">
          <CancelledNotice booking={booking} />
          <BookingQuotePanel {...props} setup={setup} />
          <BookingSlotPanel {...props} names={names} setup={setup} />
          {headcount && FAMILY_SEES.has(booking.status) && (
            <BookingGuests
              bookingId={booking.id}
              headcount={headcount}
              organizationId={organization.id}
            />
          )}
          <BookingDetails
            {...props}
            familyPage={familyPageOf(booking, organization.name)}
            names={names}
          />
          <BookingAppointments {...props} />
        </div>
      </div>
    </div>
  );
}
