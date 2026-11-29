import '../lib/intl-polyfills';
import '../global.css';

import { AppRoot } from '@mela/native/app-root';
import { applySavedTheme } from '@mela/native/appearance';
import { connectQueriesToDevice } from '@mela/native/device';
import { showPushesWhileOpen } from '@mela/native/push';
import { SheetBackdrop } from '@mela/native/ui/sheet-backdrop';
import { SplashScreen, Stack, useSegments } from 'expo-router';
import { useThemeColor } from 'heroui-native';
import { Platform } from 'react-native';
import { useUniwind } from 'uniwind';

import { useGiftsInBackground } from '../shared/gift-background';
import { IS_FIRST_LAUNCH, useClearingTheLastInstall } from '../shared/install';
import { LanguageProvider, useReadingLanguage } from '../shared/language';
import { PHONE } from '../shared/phone';
import { usePushOnThisPhone } from '../shared/push';
import { ScreenError } from '../shared/route-states';
import { ROOT, useCurrentSession, useLetGoOfRefusedSession } from '../shared/session';

/**
 * A link straight to a screen, such as a quote from the venue's WhatsApp, opens with the tabs
 * beneath it, so its back button leads into the app rather than nowhere (decision 1042).
 */
// eslint-disable-next-line @typescript-eslint/naming-convention -- the name Expo Router reads.
export const unstable_settings = { anchor: '(tabs)' };

// Held until the session has been read from the secure store, so no screen flashes past.
void SplashScreen.preventAutoHideAsync();

// The phone's chosen theme, before the first frame; a first launch's is the last install's.
if (!IS_FIRST_LAUNCH) {
  applySavedTheme(PHONE);
}

connectQueriesToDevice();
// A push that arrives while Mela is open shows as it would were Mela closed (decision 1050).
showPushesWhileOpen();

/** A sheet as tall as what it holds, with its grabber (decision 1015). */
const FITTED_SHEET = {
  presentation: 'formSheet',
  sheetAllowedDetents: 'fitToContents',
  sheetGrabberVisible: true,
  // iOS draws its own sheet's corners; Android's are square unless asked.
  ...(Platform.OS === 'android' && { sheetCornerRadius: 16 }),
} as const;

/** An organiser's, artist's, venue's or city's page, each pushed with the bar's way back. */
const PROFILES = ['organiser/[slug]', 'artist/[slug]', 'venue/[slug]', 'city/[slug]'] as const;

/** A family's pages and their guests' (doc 23's B5), each pushed with the bar's way back. */
const FAMILY_PAGES = [
  'function-gate',
  'function/[id]/index',
  'function/[id]/money',
  'function/[id]/guests',
  'function/[id]/people',
  'function/[id]/table',
  'function/[id]/gifts',
  'function/[id]/given',
  'function/[id]/abroad',
  'occasion/[id]/index',
  'occasion/[id]/guests',
  'occasion/new',
  'quote/[id]',
  'receipt/[id]',
  'invitation/[id]',
  'abroad/[key]',
] as const;

/** Help and rights (doc 23's B6), each pushed from Account or an order with the bar's way back. */
const HELP_PAGES = [
  'notifications',
  'problems',
  'problem/[reference]',
  'contacts/index',
  'complaints',
  'my-data',
  'delete-account',
] as const;

/** What a family's page adds, each a fitted sheet over it. */
const FAMILY_FORMS = [
  'function/[id]/household',
  'function/[id]/person',
  'function/[id]/correct',
  'function/[id]/give',
  'occasion/[id]/task',
  'occasion/[id]/household',
  'contacts/new',
  'contacts/[id]',
] as const;

/** Picking many people: a page sheet over the list, with its button at its foot (ADR 0015). */
const CONTACT_PICKERS = [
  'function/[id]/from-contacts',
  'occasion/[id]/from-contacts',
  'contacts/import',
] as const;

/** Every route drawn as a short sheet, which the page behind blurs for (decision 1082). */
const SHEETS: ReadonlySet<string> = new Set(['name', 'place', ...FAMILY_FORMS]);

/**
 * Mela works signed out: tickets found by a code, and every link, open without an account (ADR
 * 0012). Signing in is a sheet over whatever was open, as iOS's own sign-in sheets are.
 */
function Routes() {
  const [background, foreground, accent] = useThemeColor(['background', 'foreground', 'accent']);
  const segments = useSegments();
  const { theme } = useUniwind();

  useLetGoOfRefusedSession();
  useGiftsInBackground();
  usePushOnThisPhone();

  // A screen pushed onto a tab, with the system's back button, in the theme's colours.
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
      <Stack
        unstable_screenErrorBoundary={ScreenError}
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: background },
          statusBarStyle: theme === 'dark' ? 'light' : 'dark',
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="sign-in" options={{ presentation: 'modal' }} />
        <Stack.Screen name="order/[code]" options={{ ...header, title: '' }} />
        {/* Discovery (decision 1038): an event over its artwork, its tickets a sheet over it. */}
        <Stack.Screen name="event/[slug]/index" options={{ ...header, title: '' }} />
        {/* A page sheet, as iOS's own purchase flows are: a form sheet rearranges its scroll view
          and footer natively, which a footer that changes as tickets are held can't survive. */}
        <Stack.Screen name="event/[slug]/tickets" options={{ ...header, presentation: 'modal' }} />
        <Stack.Screen name="events" options={{ ...header, title: '' }} />
        {/* Checkout over everything, as iOS's own purchase sheets are, swiped away only on purpose. */}
        <Stack.Screen
          name="checkout/[id]"
          options={{ ...header, presentation: 'modal', gestureEnabled: false }}
        />
        {PROFILES.map((name) => (
          <Stack.Screen key={name} name={name} options={{ ...header, title: '' }} />
        ))}
        <Stack.Screen
          name="place"
          options={{
            presentation: 'formSheet',
            sheetAllowedDetents: [0.6, 1],
            sheetGrabberVisible: true,
            ...(Platform.OS === 'android' && { sheetCornerRadius: 16 }),
          }}
        />
        <Stack.Screen name="find-tickets" options={{ ...header, title: '' }} />
        {/* A family's function and its own pages, each pushed with the bar's way back (B5). */}
        {FAMILY_PAGES.map((name) => (
          <Stack.Screen key={name} name={name} options={{ ...header, title: '' }} />
        ))}
        {/* Inviting a household, or adding someone the host trusts: a short form's fitted sheet. */}
        {FAMILY_FORMS.map((name) => (
          <Stack.Screen key={name} name={name} options={FITTED_SHEET} />
        ))}
        {CONTACT_PICKERS.map((name) => (
          <Stack.Screen key={name} name={name} options={{ ...header, presentation: 'modal' }} />
        ))}
        <Stack.Screen name="add-contact" options={{ ...header, title: '' }} />
        {HELP_PAGES.map((name) => (
          <Stack.Screen key={name} name={name} options={{ ...header, title: '' }} />
        ))}
        {/* Reporting a problem from an order: a page sheet over it, as its form has a long footer. */}
        <Stack.Screen name="report/[code]" options={{ ...header, presentation: 'modal' }} />
        <Stack.Screen name="name" options={FITTED_SHEET} />
      </Stack>
      <SheetBackdrop isShown={SHEETS.has(segments.join('/'))} />
    </>
  );
}

type RootNavigatorProps = { isClearing: boolean };

function RootNavigator({ isClearing }: RootNavigatorProps) {
  const { isRestoring, user } = useCurrentSession();
  const language = useReadingLanguage(user?.language ?? null);

  if (isRestoring || isClearing) {
    return null;
  }

  SplashScreen.hide();

  return (
    <LanguageProvider language={language}>
      <Routes />
    </LanguageProvider>
  );
}

/** The root, each account's answers kept in its own encrypted database (decision 994). */
export default function RootLayout() {
  const isClearing = useClearingTheLastInstall();

  return (
    <AppRoot isClearing={isClearing} setup={ROOT}>
      <RootNavigator isClearing={isClearing} />
    </AppRoot>
  );
}
