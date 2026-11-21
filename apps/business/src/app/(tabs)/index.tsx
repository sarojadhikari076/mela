import { includesLine, roleCan } from '@mela/contracts';
import { adDay, bsDate, dateInNepal } from '@mela/i18n';
import { Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { useQuery } from '@tanstack/react-query';
import { openURL } from 'expo-linking';
import { useFocusEffect, useRouter } from 'expo-router';
import { Button, Spinner } from 'heroui-native';
import { useCallback, type ReactNode } from 'react';
import { View } from 'react-native';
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
import { usePushOffer } from '../../shared/push-offer';
import { useCurrentSession } from '../../shared/session';
import { TabHeader } from '../../shared/tab-header';
import { TabScroll } from '../../shared/tab-scroll';
import { usePull } from '../../shared/use-pull';
import { WayInCard } from '../../shared/way-in-card';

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
  const pushOffer = usePushOffer(isLockOffered);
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

  return (
    <>
      {/* A venue's door is on its Functions tab, with the functions it lets guests into. */}
      {organisation && !isVenue && canScan(organisation.role) && (
        <WayInCard
          action={t('door.card.open')}
          body={t('door.card.body')}
          onOpen={() => {
            router.push('/door');
          }}
          title={t('door.card.title')}
        />
      )}
      {sellsTickets && canSell(organisation) && (
        <WayInCard
          action={t('boxOffice.card.open')}
          body={t('boxOffice.card.body')}
          onOpen={() => {
            router.push('/box-office');
          }}
          title={t('boxOffice.card.title')}
        />
      )}
    </>
  );
}

function Waiting() {
  return (
    <Screen>
      <View className="flex-1 items-center justify-center">
        <Spinner />
      </View>
    </Screen>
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
        <Text className="text-base text-foreground">{t('failed')}</Text>
        <Button
          className="self-start"
          onPress={() => {
            void book.refetch();
          }}
          variant="secondary"
        >
          {t('retry')}
        </Button>
      </TabScroll>
    ) : (
      <Waiting />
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
    />
  );
}
