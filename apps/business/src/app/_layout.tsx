import '../lib/intl-polyfills';
import '../global.css';

import { applySavedTheme } from '@mela/native/appearance';
import { connectQueriesToDevice } from '@mela/native/device';
import { Providers } from '@mela/native/providers';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SplashScreen, Stack } from 'expo-router';
import { useThemeColor } from 'heroui-native';
import { Platform, View } from 'react-native';
import { useUniwind } from 'uniwind';
import { useTranslations } from 'use-intl';

import { LockScreen } from '../features/lock/lock-screen';
import { AppLockProvider, useAppLock } from '../shared/app-lock';
import { LanguageProvider, useReadingLanguage } from '../shared/language';
import { PHONE } from '../shared/phone';
import { useCurrentSession, useSignOut } from '../shared/session';

// Held until the session has been read from the secure store, so no screen flashes past.
void SplashScreen.preventAutoHideAsync();

// The phone's chosen theme, before the first frame, so the other one never flashes (990).
applySavedTheme(PHONE);
connectQueriesToDevice();
const queryClient = new QueryClient();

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
  const signOut = useSignOut();
  const [background, foreground, accent] = useThemeColor(['background', 'foreground', 'accent']);
  // Each screen sets the status bar on iOS (`UIViewControllerBasedStatusBarAppearance`), so it
  // follows the theme in use here; left alone, a header kept the phone's scheme (decision 990).
  const { theme } = useUniwind();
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
          <Stack.Protected guard={isSignedIn}>
            <Stack.Screen name="index" />
            <Stack.Screen
              name="account"
              options={{
                presentation: 'formSheet',
                sheetAllowedDetents: 'fitToContents',
                sheetGrabberVisible: true,
                // iOS draws its own sheet's corners; Android's are square unless asked (991).
                ...(Platform.OS === 'android' && { sheetCornerRadius: 16 }),
              }}
            />
            <Stack.Screen name="settings" options={{ ...header, title: t('title') }} />
          </Stack.Protected>
          <Stack.Protected guard={!isSignedIn}>
            <Stack.Screen name="sign-in" />
          </Stack.Protected>
          {/* Guarded by neither: two-step puts the account in use aside while it asks for the
              code, and this screen stays open through it (decision 991); a forgotten password
              is asked for from either sign-in, and a reset link may come for any account (992). */}
          <Stack.Screen name="add-account" />
          <Stack.Screen name="forgot-password" options={{ ...header, title: '' }} />
          <Stack.Screen name="reset-password" />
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

function RootNavigator() {
  const { isRestoring, isSignedIn, user } = useCurrentSession();
  const language = useReadingLanguage(user?.language ?? null);

  if (isRestoring) {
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

export default function RootLayout() {
  return (
    <Providers>
      <QueryClientProvider client={queryClient}>
        <RootNavigator />
      </QueryClientProvider>
    </Providers>
  );
}
