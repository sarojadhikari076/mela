import { includesLine, roleCan } from '@mela/contracts';
import { adDay, bsDate, dateInNepal } from '@mela/i18n';
import { usePull } from '@mela/native/pull';
import { usePushOffer } from '@mela/native/push';
import { ErrorState } from '@mela/native/ui/empty-state';
import { RowsSkeleton, StatsSkeleton } from '@mela/native/ui/skeletons';
import { TabScroll } from '@mela/native/ui/tab-scroll';
import { useQuery } from '@tanstack/react-query';
import { openURL } from 'expo-linking';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, type ReactNode } from 'react';
import { useLocale, useTranslations } from 'use-intl';

import { canSell } from '../../features/box-office/can-sell';
import { HomeScreen } from '../../features/home/home-screen';
import { LockOffer } from '../../features/lock/lock-offer';
import { OrganiserHome } from '../../features/organiser-home/organiser-home';
import { PushOffer } from '../../features/push/push-offer';
import { forwardBookQuery } from '../../features/today/forward-book';
import { TodayScreen } from '../../features/today/today-screen';
import { deviceAccountsQuery } from '../../shared/accounts';
import { useAppLock } from '../../shared/app-lock';
import { canScan } from '../../shared/door-store';
import { heldInvitation } from '../../shared/invitation';
import { OfflineNotice } from '../../shared/offline-notice';
import { useActiveOrganisation, useSwitchOrganisation } from '../../shared/organisations';
import { PHONE } from '../../shared/phone';
import { useCurrentSession } from '../../shared/session';
import { TabHeader } from '../../shared/tab-header';
import { WayInCard, WaysRow } from '../../shared/way-in-card';

/**
 * The first tab. A venue's is Today, the palace's day (decision 995); any other organisation's
 * lists the account's organisations until its own home arrives (doc 12's M5).
 */
export default function HomeRoute() {
  const router = useRouter();
  const { user, updatedAt } = useCurrentSession();
  const { organisation, isVenue } = useActiveOrganisation();
  const switchTo = useSwitchOrganisation();
  const lock = useAppLock();
  // Offered once on a phone that can lock, until it's turned on or put off (decision 981).
  const isLockOffered = !lock.isOn && !lock.isOffered && Boolean(lock.methodName);
  // Pushes, offered once the lock's offer is answered (decision 1001).
  const pushOffer = usePushOffer(PHONE, isLockOffered);
  // Read ahead, so the account sheet opens at its full height rather than growing (decision 991).
  useQuery(deviceAccountsQuery);

  // An invitation held while its person signed in or added their account opens again here (994).
  useFocusEffect(
    useCallback(() => {
      if (heldInvitation() !== null) {
        router.push('/invite');
      }
    }, [router]),
  );

  // Until the API says who is signed in: as the app opens, and as a switch of account lands.
  if (user === null) {
    return <Waiting />;
  }

  const lockOffer = isLockOffered && lock.methodName && (
    <LockOffer
      methodName={lock.methodName}
      onDismiss={lock.dismissOffer}
      onTurnOn={() => {
        void lock.setOn(true);
      }}
    />
  );
  const offers = (
    <>
      {lockOffer}
      {pushOffer.isShown && <PushOffer onDismiss={pushOffer.dismiss} onTurnOn={pushOffer.turnOn} />}
    </>
  );

  if (isVenue && organisation) {
    return (
      <TodayRoute
        offers={
          <>
            {offers}
            <WaysIn />
          </>
        }
        organizationId={organisation.id}
      />
    );
  }

  // An organisation that sells tickets has the dashboard's Home, for those who read its sales (M5).
  if (
    organisation &&
    includesLine(organisation.offers, 'tickets') &&
    roleCan(organisation.role, 'read', 'Order')
  ) {
    return (
      <OrganiserHome
        notices={
          <>
            <OfflineNotice updatedAt={updatedAt} />
            {offers}
          </>
        }
        organizationId={organisation.id}
        timeZone={organisation.timeZone}
        ways={<WaysIn />}
      />
    );
  }

  return (
    <HomeScreen
      isSwitching={switchTo.isPending}
      notice={
        <>
          <OfflineNotice updatedAt={updatedAt} />
          {offers}
          <WaysIn />
        </>
      }
      onCreateOrganisation={() => {
        router.push('/create-organisation');
      }}
      onOpenAccount={() => {
        router.push('/account');
      }}
      onSwitch={(organizationId) => {
        switchTo.mutate(organizationId);
      }}
      user={user}
    />
  );
}

/**
 * The ways into work the account's role does here, from home: the door, for anyone who scans
 * (decision 1005), and the box office, for anyone who sells tickets where it is on (M4), a
 * palace that sells tickets too included.
 */
function WaysIn() {
  const t = useTranslations();
  const router = useRouter();
  const { organisation, isVenue } = useActiveOrganisation();
  const sellsTickets = organisation !== null && includesLine(organisation.offers, 'tickets');

  const scans = organisation !== null && !isVenue && canScan(organisation.role);
  const sells = sellsTickets && canSell(organisation);

  if (!scans && !sells) {
    return null;
  }

  return (
    <WaysRow>
      {/* A venue's door is on its Functions tab, with the functions it lets guests into. */}
      {scans && (
        <WayInCard
          body={t('door.card.body')}
          icon="scan"
          onOpen={() => {
            router.push('/door');
          }}
          title={t('door.card.title')}
        />
      )}
      {sells && (
        <WayInCard
          body={t('boxOffice.card.body')}
          icon="boxOffice"
          onOpen={() => {
            router.push('/box-office');
          }}
          title={t('boxOffice.card.title')}
        />
      )}
    </WaysRow>
  );
}

type WaitingProps = { header?: ReactNode };

/**
 * Until the first answer: the page's own shape, its header and the figures and rows to come, so
 * the first frame already looks like the page rather than a spinner on an empty screen (1015).
 */
function Waiting({ header }: WaitingProps) {
  return (
    <TabScroll>
      {header}
      <StatsSkeleton />
      <RowsSkeleton rows={4} />
    </TabScroll>
  );
}

type TodayRouteProps = { organizationId: string; offers: ReactNode };

/** Today, from the forward book: kept on the phone, so it opens offline with when it was fetched. */
function TodayRoute({ organizationId, offers }: TodayRouteProps) {
  const t = useTranslations('today');
  const router = useRouter();
  const language = useLocale();
  const book = useQuery(forwardBookQuery(organizationId));
  // The spinner for a pull alone, not for the refetch as the app comes back.
  const pull = usePull(() => book.refetch());
  const day = book.data?.today ?? dateInNepal(new Date());
  const header = (
    <TabHeader subtitle={`${bsDate(day, language)} · ${adDay(day, language)}`} title={t('title')} />
  );

  if (book.data === undefined) {
    return book.isError ? (
      <TabScroll>
        {header}
        <ErrorState
          onRetry={() => {
            void book.refetch();
          }}
          retry={t('retry')}
          title={t('failed')}
        />
      </TabScroll>
    ) : (
      <Waiting header={header} />
    );
  }

  return (
    <TodayScreen
      book={book.data}
      header={header}
      isRefreshing={pull.isRefreshing}
      notices={
        <>
          <OfflineNotice updatedAt={book.dataUpdatedAt} />
          {offers}
        </>
      }
      onCall={(phone) => {
        void openURL(`tel:${phone}`);
      }}
      onOpenBooking={(bookingId) => {
        router.push({ pathname: '/booking/[id]', params: { id: bookingId } });
      }}
      onRefresh={pull.onRefresh}
      onSeeAll={() => {
        router.navigate('/bookings');
      }}
    />
  );
}
