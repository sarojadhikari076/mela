import { CircleCheck, CircleXmark, Comment, Hourglass, ListUl, Flag } from '@gravity-ui/icons';
import { BOOKING_STATUSES, includesLine, roleCan, type BookingStatus } from '@mela/contracts';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { BookingRows, type Names } from '../../../../components/bookings/booking-rows';
import { LogEnquiryButton } from '../../../../components/bookings/log-enquiry-button';
import { getBookings } from '../../../../lib/server/bookings';
import { getActiveMembership } from '../../../../lib/server/session';
import { getVenueSetup } from '../../../../lib/server/venue';
import { PageHeader } from '../../../../shared/shell/page-header';
import { UrlTabs } from '../../../../shared/url-tabs';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('bookings.list');

  return { title: `${t('title')} · Mela` };
}

const TAB_ICON = 'size-4';

const ICONS: Record<BookingStatus, typeof ListUl> = {
  ENQUIRY: Comment,
  HELD: Hourglass,
  CONFIRMED: CircleCheck,
  COMPLETED: Flag,
  CANCELLED: CircleXmark,
};

/**
 * A venue's enquiries and bookings (doc 22, P1d), one tab a state so a manager sees what needs a
 * call: enquiries to follow up, holds about to lapse, confirmed functions. Logging a family is the
 * page's one action.
 */
export default async function BookingsPage() {
  const organization = await getActiveMembership();

  if (!organization || !includesLine(organization.offers, 'venue')) {
    notFound();
  }

  // Each tab its own read, so an older hold or booking is never pushed out by newer enquiries.
  const [t, setup, list, ...byStatus] = await Promise.all([
    getTranslations('bookings'),
    getVenueSetup(organization.id),
    getBookings(organization.id),
    ...BOOKING_STATUSES.map((status) => getBookings(organization.id, status)),
  ]);

  if (!list || !setup) {
    notFound();
  }

  const names: Names = {
    halls: Object.fromEntries(setup.halls.map(({ id, name }) => [id, name])),
    shifts: Object.fromEntries(setup.shifts.map(({ id, name }) => [id, name])),
  };
  const canWrite = roleCan(organization.role, 'write', 'Booking');
  const tabs = [
    {
      id: 'all',
      label: t('list.all'),
      icon: <ListUl aria-hidden className={TAB_ICON} />,
      content: <BookingRows bookings={list.bookings} names={names} />,
    },
    ...BOOKING_STATUSES.map((status, index) => {
      const Icon = ICONS[status];

      return {
        id: status.toLowerCase(),
        label: t(`status.${status}`),
        icon: <Icon aria-hidden className={TAB_ICON} />,
        content: <BookingRows bookings={byStatus[index]?.bookings ?? []} names={names} />,
      };
    }),
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        actions={canWrite && <LogEnquiryButton organizationId={organization.id} />}
        description={t('list.description')}
        title={t('list.title')}
      />
      <UrlTabs fallback="all" label={t('list.label')} tabs={tabs} />
    </div>
  );
}
