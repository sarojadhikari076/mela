import { ADAPTIVE_ICON, EXPERIMENTS, SHARED_PLUGINS } from '@mela/config/expo/app-config';
import type { ConfigContext, ExpoConfig } from 'expo/config';

/** The storefront, whose order and ticket links open the app once its files are served there. */
const STOREFRONT_HOST = 'melatickets.com';

/**
 * Mela, the buyers' app (doc 23): tickets, a family's function and its guests. The native projects
 * are generated from this file by `expo prebuild` and never committed. The bundle id can never
 * change once the app is published (decision 979).
 */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Mela',
  slug: 'mela',
  scheme: 'mela',
  version: '0.1.0',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  // Marigold with the ink mark, the web's icon (doc 04).
  icon: './assets/icon.png',
  ios: {
    bundleIdentifier: 'com.melatickets.app',
    supportsTablet: true,
    // The storefront's ticket links open here (doc 23's links). Only a build signed by Mela's
    // Apple team can claim them, so a development build on a Mac with no team uses the scheme.
    ...(process.env.APPLE_TEAM_ID && {
      associatedDomains: [`applinks:${STOREFRONT_HOST}`, `webcredentials:${STOREFRONT_HOST}`],
    }),
  },
  android: {
    package: 'com.melatickets.app',
    // Nothing of the session, the database or its key goes into Android's backups (doc 23).
    allowBackup: false,
    intentFilters: [
      {
        action: 'VIEW',
        autoVerify: true,
        data: [
          { scheme: 'https', host: STOREFRONT_HOST, pathPrefix: '/orders' },
          { scheme: 'https', host: STOREFRONT_HOST, path: '/find-tickets' },
        ],
        category: ['BROWSABLE', 'DEFAULT'],
      },
    ],
    adaptiveIcon: ADAPTIVE_ICON,
  },
  // Over-the-air updates come with the first store build (decision 978).
  updates: { enabled: false },
  // The router, the mark, both languages, the encrypted database and Inter, as Mela Business has
  // them. Mela adds no native module of its own yet.
  plugins: SHARED_PLUGINS,
  // The app's name under its icon on a phone set to Nepali.
  locales: { ne: './locales/ne.json' },
  experiments: EXPERIMENTS,
});
