import { adDay, bsDate, dateInNepal } from '@mela/i18n';
import { Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { useQuery } from '@tanstack/react-query';
import { openURL } from 'expo-linking';
import { useFocusEffect, useRouter } from 'expo-router';
import { Button, Spinner } from 'heroui-native';
import { useCallback, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { DoorCard } from '../../features/door/door-card';
import { HomeScreen } from '../../features/home/home-screen';
import { LockOffer } from '../../features/lock/lock-offer';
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
    return <TodayRoute offers={offers} organizationId={organisation.id} />;
  }

  return (
    <HomeScreen
      isSwitching={switchTo.isPending}
      notice={
        <>
          <OfflineNotice updatedAt={updatedAt} />
          {offers}
          {organisation && canScan(organisation.role) && (
            <DoorCard
              onOpen={() => {
                router.push('/door');
              }}
            />
          )}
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
  const [isPulling, setIsPulling] = useState(false);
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
      isRefreshing={isPulling}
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
      onRefresh={() => {
        setIsPulling(true);
        void book.refetch().finally(() => {
          setIsPulling(false);
        });
      }}
    />
  );
}
