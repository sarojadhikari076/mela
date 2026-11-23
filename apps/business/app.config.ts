import type { ConfigContext, ExpoConfig } from 'expo/config';

/** The dashboard, whose links open the app once its files are served there (decision 1002). */
const DASHBOARD_HOST = 'app.melatickets.com';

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
  // Marigold with the ink mark, the web's icon: marigold is the brand on dark ground (doc 04).
  icon: './assets/icon.png',
  ios: {
    bundleIdentifier: 'com.melatickets.business',
    supportsTablet: true,
    // The dashboard's venue pages, password resets and invitations open here, and its saved
    // passwords fill the sign-in (decision 1002; the paths are in `@mela/contracts`). Only a build
    // signed by Mela's Apple team can claim them, and Xcode won't build the entitlement without
    // one, so a development build on a Mac with no team leaves them out and uses the scheme.
    ...(process.env.APPLE_TEAM_ID && {
      associatedDomains: [`applinks:${DASHBOARD_HOST}`, `webcredentials:${DASHBOARD_HOST}`],
    }),
  },
  android: {
    package: 'com.melatickets.business',
    // Nothing of the session, the database or its key goes into Android's backups (doc 23).
    allowBackup: false,
    // The same links as on iOS, less a team email's switch: Android can't match its query.
    intentFilters: [
      {
        action: 'VIEW',
        autoVerify: true,
        data: [
          { scheme: 'https', host: DASHBOARD_HOST, pathPrefix: '/venue' },
          { scheme: 'https', host: DASHBOARD_HOST, path: '/reset-password' },
          { scheme: 'https', host: DASHBOARD_HOST, path: '/invite' },
        ],
        category: ['BROWSABLE', 'DEFAULT'],
      },
    ],
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      monochromeImage: './assets/monochrome-icon.png',
      backgroundColor: '#f8a300',
    },
  },
  // Over-the-air updates come with the first store build (doc 12's R1, decision 978).
  updates: { enabled: false },
  plugins: [
    'expo-router',
    // The mark on the app's own background: ink on light, marigold on dark (doc 04, decision 995).
    [
      'expo-splash-screen',
      {
        image: './assets/splash.png',
        imageWidth: 160,
        backgroundColor: '#f5f5f5',
        dark: { image: './assets/splash-dark.png', backgroundColor: '#060606' },
      },
    ],
    // English and Nepali in the phone's per-app language setting, so staff can read the app in
    // Nepali on an English phone; neither is written right to left (decision 989).
    ['expo-localization', { supportedLocales: ['en', 'ne'], supportsRTL: false }],
    // The app lock (decision 990). iOS shows this before Face ID is first used.
    [
      'expo-local-authentication',
      { faceIDPermission: 'Mela Business locks with Face ID, so only you can open it.' },
    ],
    // Each signed-in person's database is encrypted with SQLCipher (decision 994).
    ['expo-sqlite', { useSQLCipher: true }],
    // Scans the door couldn't send are sent while the app is away, when iOS or Android allow (1007).
    'expo-background-task',
    // The door reads a ticket's QR (decision 1005). No microphone: it never records.
    [
      'expo-camera',
      {
        cameraPermission: 'Mela Business uses the camera to read tickets’ QR codes at the door.',
        recordAudioAndroid: false,
      },
    ],
    // Push: a new enquiry, a payment due tomorrow, the morning's functions (decision 1001). The
    // icon Android shows in its status bar is the mark alone, in white.
    ['expo-notifications', { icon: './assets/monochrome-icon.png', color: '#e50914' }],
    // An event's cover and logo, from the phone's photos (decision 1023). Never the camera.
    [
      'expo-image-picker',
      {
        photosPermission: 'Mela Business opens your photos so you can choose an event’s images.',
        cameraPermission: false,
        microphonePermission: false,
      },
    ],
    // Inter, as on the dashboard, named by its PostScript names so one name works on iOS and
    // Android alike (decision 994). Nepali falls back to the phone's own Devanagari font.
    [
      'expo-font',
      {
        fonts: ['Regular', 'Medium', 'SemiBold', 'Bold'].map(
          (face) => `../../packages/native/fonts/Inter-${face}.ttf`,
        ),
      },
    ],
  ],
  // The same Face ID message in Nepali, for a phone or app set to Nepali.
  locales: { ne: './locales/ne.json' },
  experiments: {
    typedRoutes: true,
    // React Compiler memoises every component and hook at build time, so a list's rows and a
    // screen's sections re-render only when what they read changes (decision 1015).
    reactCompiler: true,
  },
  // The EAS project push tokens are issued for (doc 12's M0). Until it exists, the app registers
  // no device, and says nothing of it (decision 1001).
  extra: {
    eas: process.env.EAS_PROJECT_ID ? { projectId: process.env.EAS_PROJECT_ID } : undefined,
  },
});
