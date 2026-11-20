import '../lib/intl-polyfills';
import '../global.css';

import { connectQueriesToDevice } from '@mela/native/device';
import { Providers } from '@mela/native/providers';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SplashScreen, Stack } from 'expo-router';

import { deviceLanguage, LanguageProvider } from '../shared/language';
import { useCurrentSession } from '../shared/session';

// Held until the session has been read from the secure store, so no screen flashes past.
void SplashScreen.preventAutoHideAsync();

connectQueriesToDevice();
const queryClient = new QueryClient();

/** Signed in, the app; signed out, only sign-in (Expo Router's protected routes). */
function RootNavigator() {
  const { isPending, isSignedIn, user } = useCurrentSession();

  if (isPending) {
    return null;
  }

  SplashScreen.hide();

  return (
    <LanguageProvider language={user?.language ?? deviceLanguage()}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={isSignedIn}>
          <Stack.Screen name="index" />
        </Stack.Protected>
        <Stack.Protected guard={!isSignedIn}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
      </Stack>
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
