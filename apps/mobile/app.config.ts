import {
  ADAPTIVE_ICON,
  EXPERIMENTS,
  forPersonalTeam,
  inkAccent,
  SHARED_PLUGINS,
} from '@mela/config/expo/app-config';
import { MELA_ANDROID_PATHS } from '@mela/contracts';
import type { ConfigContext, ExpoConfig } from 'expo/config';
import * as configPlugins from 'expo/config-plugins';

/** The storefront, whose order and ticket links open the app once its files are served there. */
const STOREFRONT_HOST = 'melatickets.com';

/** Apple Pay's merchant, registered under Mela's Apple team (doc 23's payments, M0). */
const APPLE_PAY_MERCHANT_ID = 'merchant.com.melatickets';

/**
 * Mela, the buyers' app (doc 23): tickets, a family's function and its guests. The native projects
 * are generated from this file by `expo prebuild` and never committed. The bundle id can never
 * change once the app is published (decision 979).
 */
export default ({ config }: ConfigContext): ExpoConfig =>
  // Android's dialogs and controls in ink, not AppCompat's teal (decision 1081).
  inkAccent(configPlugins)(
    forPersonalTeam<ExpoConfig>(
      {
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
          infoPlist: {
            // PaymentSheet reads a card with the camera rather than have it typed, which App Review
            // expects a reason for (decision 976).
            NSCameraUsageDescription: 'Mela uses the camera to read your card when you pay.',
          },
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
          // The storefront's pages Mela has a screen for, as `@mela/contracts` lists them (decision
          // 1040): an event by exactly one slug, so its checkout and help stay on the web.
          intentFilters: [
            {
              action: 'VIEW',
              autoVerify: true,
              data: [
                ...MELA_ANDROID_PATHS.patterns.map((pathAdvancedPattern) => ({
                  scheme: 'https',
                  host: STOREFRONT_HOST,
                  pathAdvancedPattern,
                })),
                ...MELA_ANDROID_PATHS.prefixes.map((pathPrefix) => ({
                  scheme: 'https',
                  host: STOREFRONT_HOST,
                  pathPrefix,
                })),
                ...MELA_ANDROID_PATHS.paths.map((path) => ({
                  scheme: 'https',
                  host: STOREFRONT_HOST,
                  path,
                })),
              ],
              category: ['BROWSABLE', 'DEFAULT'],
            },
          ],
          adaptiveIcon: ADAPTIVE_ICON,
          // The calendar's plugin asks for both, but the New Event form is the calendar app's own
          // screen, opened by an intent that needs neither: Mela never reads a buyer's calendar.
          blockedPermissions: [
            'android.permission.READ_CALENDAR',
            'android.permission.WRITE_CALENDAR',
          ],
        },
        // Over-the-air updates come with the first store build (decision 978).
        updates: { enabled: false },
        // The router, the mark, both languages, the encrypted database and Inter, as Mela Business has
        // them; then what only Mela has.
        plugins: [
          ...SHARED_PLUGINS,
          // An event into the phone's calendar through its own New Event form, which asks nothing on
          // iOS 17 and later. Apple still wants the reason named for anything linking EventKit.
          [
            'expo-calendar',
            {
              writeOnlyAccess: true,
              writeOnlyCalendarPermission:
                'Mela adds the events you have tickets for to your calendar.',
              calendarPermission: 'Mela adds the events you have tickets for to your calendar.',
              remindersPermission: false,
            },
          ],
          // The address book, read when a family picks whom to invite; only the people picked are
          // sent to Mela (ADR 0015). Apple and Google want the reason named.
          [
            'expo-contacts',
            {
              contactsPermission:
                'Mela shows your contacts so you can pick whom to invite to your function. Only the people you pick are saved to your account.',
            },
          ],
          // PaymentSheet with Apple Pay under Mela's merchant id, and Google Pay (decision 976). Stripe's
          // iOS SDK comes through CocoaPods: through Swift Package Manager it needs every pod built as a
          // dynamic framework, which the rest of the app's native modules aren't (doc 16).
          [
            '@stripe/stripe-react-native',
            { merchantIdentifier: APPLE_PAY_MERCHANT_ID, enableGooglePay: true, disableSPM: true },
          ],
          // Gifts written at the gift table with no signal are sent while the app is away, when iOS or
          // Android allow (decision 952's rules on a phone).
          'expo-background-task',
          // Tickets ready, the day before, a change, a family's guests and a reply (decision 1050),
          // with Android's small icon in the house's red, as Mela Business's.
          ['expo-notifications', { icon: './assets/monochrome-icon.png', color: '#e50914' }],
          // The family's own sagun QR for the page from abroad, from the phone's photos (decision 963).
          // Never the camera.
          [
            'expo-image-picker',
            {
              photosPermission: 'Mela opens your photos so you can add your family’s QR for sagun.',
              cameraPermission: false,
              microphonePermission: false,
            },
          ],
        ],
        // The app's name under its icon on a phone set to Nepali.
        locales: { ne: './locales/ne.json' },
        experiments: EXPERIMENTS,
        // The EAS project push tokens are issued for (doc 12's M0). Until it exists, Mela registers no
        // device, and Account › Notifications says so (decision 1050).
        extra: {
          eas: process.env.EAS_PROJECT_ID ? { projectId: process.env.EAS_PROJECT_ID } : undefined,
        },
      },
      configPlugins.withEntitlementsPlist,
    ),
  );
