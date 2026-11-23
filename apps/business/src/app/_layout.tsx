import '../lib/intl-polyfills';
import '../global.css';

import { applySavedTheme } from '@mela/native/appearance';
import { AccountQueryProvider } from '@mela/native/cache';
import { connectQueriesToDevice } from '@mela/native/device';
import { Providers } from '@mela/native/providers';
import { SplashScreen, Stack } from 'expo-router';
import { useThemeColor } from 'heroui-native';
import { Platform, View } from 'react-native';
import { useUniwind } from 'uniwind';
import { useTranslations } from 'use-intl';

import { LockScreen } from '../features/lock/lock-screen';
import { APP_VERSION } from '../lib/config';
import { useLetGoOfRefusedSession } from '../shared/accounts';
import { AppLockProvider, useAppLock } from '../shared/app-lock';
import { useDoorInBackground } from '../shared/door-background';
import { useSignOutAsking } from '../shared/door-sign-out';
import { IS_FIRST_LAUNCH, useClearingTheLastInstall } from '../shared/install';
import { LanguageProvider, useReadingLanguage } from '../shared/language';
import { PHONE } from '../shared/phone';
import { showPushesWhileOpen } from '../shared/push';
import { usePushOnThisPhone } from '../shared/push-taps';
import { queryClient } from '../shared/query-client';
import { APP, auth, keepsAnswer, ownerOfAnswers, useCurrentSession } from '../shared/session';

// Held until the session has been read from the secure store, so no screen flashes past.
void SplashScreen.preventAutoHideAsync();

// The phone's chosen theme, before the first frame, so the other one never flashes (990). A first
// launch skips it: what the Keychain holds is the last install's, about to be cleared (994).
if (!IS_FIRST_LAUNCH) {
  applySavedTheme(PHONE);
}

connectQueriesToDevice();
showPushesWhileOpen();

/** Page sheets with their own bar, as iOS's Calendar opens a new event (decisions 996, 997). */
const PAGE_SHEETS = [
  // A fee agreed with an organisation, from the console (decision 1031).
  'console-fee-override',
  'console-notice',
  'console-setting',
  'console-city',
  'venue-hall',
  'venue-package',
  'venue-peak',
  'venue-terms',
  'change-password',
  'create-organisation',
  'slot',
  // Its tickets are a list as long as the event's: a sheet that scrolls (decision 1015).
  'event-gate',
  'enquiry',
  'hold',
  'booking-details',
  'quote',
  'schedule',
  'payment',
  'refund',
  'order-buyer',
  'issue-log',
  'event-staff',
  'event-guest',
  'guest-import',
  'event-allocation',
  // Setting an event up (decision 1023): the wizard and every form longer than a field or two.
  'event-new',
  'event-ticket',
  'event-option',
  'event-promo',
] as const;

/**
 * Short forms, a field or two, as sheets only as tall as what they hold (decision 1015): the
 * plates, why a payment is voided, a visit, a payout, a ticket's holder, a name, an invitation. Anything holding a list
 * that grows with the event is a page sheet that scrolls instead.
 */
const FITTED_SHEETS = [
  // The console's reason or reference for an action (decision 1029).
  'console-reason',
  'console-policy',
  'console-saait-add',
  'venue-shift',
  'venue-add-on',
  'appointment',
  'plates',
  'void-payment',
  'order-holder',
  'payout',
  'profile',
  'team-invite',
  'team-role',
  'event-category',
  'event-pool',
] as const;

/** A sheet as tall as what it holds, with its grabber (991). */
const FITTED_SHEET = {
  presentation: 'formSheet',
  sheetAllowedDetents: 'fitToContents',
  sheetGrabberVisible: true,
  // iOS draws its own sheet's corners; Android's are square unless asked (991).
  ...(Platform.OS === 'android' && { sheetCornerRadius: 16 }),
} as const;

/** Pages pushed onto a tab with the app's bar: a booking, a function, the door, the box office, an order, an issue, an event. */
const PAGES = [
  // Mela's console, for its own staff (decision 1029).
  'console',
  'console-events',
  'console-payouts',
  'console-refunds',
  'console-checks',
  'console-check',
  'console-complaints',
  'console-complaint',
  'console-door-fees',
  'console-orders',
  'console-organisations',
  'console-organisation',
  'console-people',
  'console-person',
  'console-log',
  'console-system',
  'console-notices',
  'console-saait',
  'console-settings',
  'console-discovery',
  'console-featured-add',
  'console-merge',
  'venue-setup',
  'organisation-general',
  'organisation-branding',
  'organisation-profile',
  'organisation-payments',
  'organisation-rupee-check',
  'organisation-tax',
  'organisation-plan',
  'organisation-activity',
  'team',
  'notifications',
  'security',
  'two-step',
  'my-organisations',
  'booking/[id]',
  'function/[id]',
  'door/index',
  'door/[id]',
  'box-office/index',
  'box-office/[id]',
  'order/[id]',
  'issue/[id]',
  'event/[id]',
  'event-door',
  'event-guests',
  'event-box-office',
  'event-tickets',
  'event-options',
  'event-capacity',
  'event-promotions',
  'event-settings',
  'event-attendees',
  'event-issues',
  'statement',
  'entertainment-tax',
] as const;

type RoutesProps = { isSignedIn: boolean };

/**
 * Signed in, the app; signed out, only sign-in (Expo Router's protected routes); adding another
 * account, either (decision 991). With the app
 * lock down, its screen lies over whichever was open, which a screen reader no longer reaches,
 * and unlocking goes back to it as it was (decision 990).
 */
function Routes({ isSignedIn }: RoutesProps) {
  const t = useTranslations('settings');
  const lock = useAppLock();
  const signOut = useSignOutAsking();
  const [background, foreground, accent] = useThemeColor(['background', 'foreground', 'accent']);
  // Each screen sets the status bar on iOS (`UIViewControllerBasedStatusBarAppearance`), so it
  // follows the theme in use here; left alone, a header kept the phone's scheme (decision 990).
  const { theme } = useUniwind();

  // Here rather than above: once the session is read and a reinstall's leftovers are cleared (994).
  useLetGoOfRefusedSession();
  usePushOnThisPhone();
  // A screen pushed onto another, with the system's back button, in the theme's colours.
  const header = {
    headerShown: true,
    headerStyle: { backgroundColor: background },
    headerTintColor: accent,
    headerTitleStyle: { color: foreground },
    headerShadowVisible: false,
    headerBackButtonDisplayMode: 'minimal',
  } as const;

  return (
    <>
      <View
        accessibilityElementsHidden={lock.isLocked}
        className="flex-1"
        importantForAccessibility={lock.isLocked ? 'no-hide-descendants' : 'auto'}
      >
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: background },
            statusBarStyle: theme === 'dark' ? 'light' : 'dark',
          }}
        >
          {/* Each guard names where it sends you: left to itself, Expo Router picks the open
              route with the shortest name, which became `invite` once it existed (994). */}
          <Stack.Protected guard={isSignedIn} redirectTo="/sign-in">
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="account" options={FITTED_SHEET} />
            <Stack.Screen name="organisations" options={FITTED_SHEET} />
            {FITTED_SHEETS.map((name) => (
              <Stack.Screen key={name} name={name} options={FITTED_SHEET} />
            ))}
            {PAGE_SHEETS.map((name) => (
              <Stack.Screen key={name} name={name} options={{ ...header, presentation: 'modal' }} />
            ))}
            {PAGES.map((name) => (
              <Stack.Screen key={name} name={name} options={header} />
            ))}
            <Stack.Screen name="settings" options={{ ...header, title: t('title') }} />
            {/* A team email's link into a venue page, switching organisation first (1002). */}
            <Stack.Screen name="switch" options={{ animation: 'none' }} />
            <Stack.Screen name="delete-account" options={{ ...header, title: '' }} />
          </Stack.Protected>
          <Stack.Protected guard={!isSignedIn} redirectTo="/">
            <Stack.Screen name="sign-in" />
            <Stack.Screen name="sign-up" />
          </Stack.Protected>
          {/* Guarded by neither: two-step puts the account in use aside while it asks for the
              code, and this screen stays open through it (decision 991); a forgotten password
              is asked for from either sign-in, and a reset link may come for any account (992). */}
          <Stack.Screen name="add-account" />
          <Stack.Screen name="forgot-password" options={{ ...header, title: '' }} />
          <Stack.Screen name="reset-password" />
          {/* An invitation's link, for whoever is signed in, or nobody (994). */}
          <Stack.Screen name="invite" />
          {/* Hermes's formatting against Node's golden file; development builds only (994). */}
          <Stack.Screen name="golden" />
        </Stack>
      </View>
      {lock.isLocked && (
        <View className="absolute inset-0">
          <LockScreen
            methodName={lock.methodName}
            onSignOut={signOut}
            onUnlock={() => {
              void lock.unlock();
            }}
          />
        </View>
      )}
    </>
  );
}

type RootNavigatorProps = { isClearing: boolean };

function RootNavigator({ isClearing }: RootNavigatorProps) {
  const { isRestoring, isSignedIn, user } = useCurrentSession();

  // The door's waiting scans, sent while the app is away, for the account in use (1007).
  useDoorInBackground();
  const language = useReadingLanguage(user?.language ?? null);

  if (isRestoring || isClearing) {
    return null;
  }

  SplashScreen.hide();

  return (
    <LanguageProvider language={language}>
      <AppLockProvider isSignedIn={isSignedIn} store={PHONE}>
        <Routes isSignedIn={isSignedIn} />
      </AppLockProvider>
    </LanguageProvider>
  );
}

/**
 * The query cache, kept in the account in use's encrypted database (decision 994). Read from the
 * session itself, which Better Auth restores from the secure store with no signal, so the app opens
 * offline with what it last knew.
 */
function RootLayout() {
  const { data: session } = auth.useSession();
  // A reinstall's leftover session names an account until it's cleared; its database stays shut.
  const isClearing = useClearingTheLastInstall();

  return (
    <Providers>
      <AccountQueryProvider
        app={APP}
        client={queryClient}
        keeps={keepsAnswer}
        ownerOf={ownerOfAnswers}
        userId={isClearing ? null : (session?.user.id ?? null)}
        version={APP_VERSION}
      >
        <RootNavigator isClearing={isClearing} />
      </AccountQueryProvider>
    </Providers>
  );
}

export default RootLayout;
