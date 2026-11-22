import { roleCan } from '@mela/contracts';
import { useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { CalendarScreen } from '../../features/calendar/calendar-screen';
import { useMonthCalendar } from '../../features/calendar/use-month-calendar';
import { OfflineNotice } from '../../shared/offline-notice';
import { useActiveOrganisation } from '../../shared/organisations';
import { TabHeader } from '../../shared/tab-header';

/** A venue's calendar tab (decision 996). Hidden for any other organisation. */
export default function CalendarRoute() {
  const { organisation, isVenue } = useActiveOrganisation();

  if (!organisation || !isVenue) {
    return null;
  }

  return (
    <VenueCalendar
      canWrite={roleCan(organisation.role, 'write', 'Booking')}
      // A new organisation starts on its own today, with nothing chosen of the last one's.
      key={organisation.id}
      organizationId={organisation.id}
    />
  );
}

type VenueCalendarProps = { organizationId: string; canWrite: boolean };

function VenueCalendar({ organizationId, canWrite }: VenueCalendarProps) {
  const t = useTranslations('calendar');
  const router = useRouter();
  const { month, updatedAt, ...calendar } = useMonthCalendar(organizationId);

  return (
    <CalendarScreen
      {...calendar}
      canWrite={canWrite}
      header={<TabHeader title={t('title')} />}
      notices={<OfflineNotice updatedAt={updatedAt} />}
      onOpenSlot={(date, slot) => {
        router.push({
          pathname: '/slot',
          params: {
            date,
            hallId: slot.hallId,
            shiftId: slot.shiftId,
            year: String(month.year),
            month: String(month.month),
          },
        });
      }}
    />
  );
}
