import '../global.css';

import { Stack } from 'expo-router';

import { Providers } from '../shared/providers';

export default function RootLayout() {
  return (
    <Providers>
      <Stack screenOptions={{ headerShown: false }} />
    </Providers>
  );
}
