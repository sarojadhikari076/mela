import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Mela Business (doc 23). The native projects are generated from this file by `expo prebuild`
 * and never committed. The bundle id can never change once the app is published (decision 979).
 */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Mela Business',
  slug: 'mela-business',
  scheme: 'melabusiness',
  version: '0.1.0',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: 'com.melatickets.business',
    supportsTablet: true,
  },
  android: {
    package: 'com.melatickets.business',
  },
  // Over-the-air updates come with the first store build (doc 12's R1, decision 978).
  updates: { enabled: false },
  plugins: ['expo-router'],
  experiments: {
    typedRoutes: true,
  },
});
