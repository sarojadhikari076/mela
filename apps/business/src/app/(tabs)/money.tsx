import { roleCan } from '@mela/contracts';
import { addDays, dateInNepal, formatMoney, takingsDays, type TakingsRange } from '@mela/i18n';
import { usePull } from '@mela/native/pull';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { useShareMessage } from '../../features/bookings/use-payment-actions';
import { OrganiserMoney } from '../../features/finance/organiser-money';
import { moneyDueQuery, takingsQuery } from '../../features/takings/takings-query';
import { TakingsScreen, type TakingsTab } from '../../features/takings/takings-screen';
import { familyWords } from '../../shared/family-words';
import { OfflineNotice } from '../../shared/offline-notice';
import { useActiveOrganisation } from '../../shared/organisations';
import { TabHeader } from '../../shared/tab-header';

/** The week ahead, the money due a palace plans its week around. */
const WEEK = 7;

/**
 * The Money tab: a venue's takings (decision 999), or an organiser's sales, payouts, statement and
 * entertainment tax (decision 1014). Hidden for anyone else.
 */
export default function MoneyRoute() {
  const { organisation, isVenue } = useActiveOrganisation();

  if (!organisation) {
    return null;
  }

  return isVenue ? (
    <VenueTakings
      key={organisation.id}
      canWrite={roleCan(organisation.role, 'write', 'Booking')}
      organizationId={organisation.id}
      venueName={organisation.name}
    />
  ) : (
    <OrganiserMoney
      key={organisation.id}
      organizationId={organisation.id}
      ownCurrency={organisation.currency}
      role={organisation.role}
      timeZone={organisation.timeZone}
    />
  );
}

type VenueTakingsProps = { organizationId: string; venueName: string; canWrite: boolean };

function VenueTakings({ organizationId, venueName, canWrite }: VenueTakingsProps) {
  const t = useTranslations('money.page');
  const router = useRouter();
  const shareMessage = useShareMessage();
  const [today] = useState(() => dateInNepal(new Date()));
  const [tab, setTab] = useState<TakingsTab>('takings');
  const [range, setRange] = useState<TakingsRange>('today');
  const { from, to } = takingsDays(range, today);
  const takings = useQuery(takingsQuery(organizationId, from, to));
  const due = useQuery(moneyDueQuery(organizationId, addDays(today, WEEK)));
  const shown = tab === 'takings' ? takings : due;
  const pull = usePull(() => Promise.all([takings.refetch(), due.refetch()]));

  return (
    <TakingsScreen
      due={due.data}
      failed={shown.isError}
      header={<TabHeader title={t('title')} />}
      isRefreshing={pull.isRefreshing}
      notices={<OfflineNotice updatedAt={shown.dataUpdatedAt} />}
      onOpen={(bookingId) => {
        router.push({ pathname: '/booking/[id]', params: { id: bookingId } });
      }}
      onRange={setRange}
      onRecordPayment={
        canWrite
          ? (bookingId) => {
              router.push({ pathname: '/payment', params: { bookingId } });
            }
          : undefined
      }
      onRefresh={pull.onRefresh}
      onRemind={(booking) => {
        // In Nepali, as the family reads it, whatever the app's language (decision 912).
        const message = familyWords('dueText', {
          family: booking.familyName,
          amount: formatMoney({
            amountMinor: booking.dueByMinor,
            currency: due.data?.currency ?? 'NPR',
          }),
          venue: venueName,
        });

        shareMessage('share', message);
      }}
      onRetry={() => {
        void shown.refetch();
      }}
      onTab={setTab}
      range={range}
      tab={tab}
      takings={takings.data}
    />
  );
}
