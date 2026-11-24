/**
 * What both Expo apps' native projects share (doc 23): the mark, the languages, the fonts, the
 * encrypted database and the build features. Each app's `app.config.ts` adds what only it has.
 */

/** Marigold behind the mark on Android's adaptive icon, as on the web (doc 04). */
const ADAPTIVE_ICON = {
  foregroundImage: './assets/adaptive-icon.png',
  monochromeImage: './assets/monochrome-icon.png',
  backgroundColor: '#f8a300',
};

/** The plugins every app runs, in the order each needs them. */
const SHARED_PLUGINS = [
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
  // English and Nepali in the phone's per-app language setting, so someone can read the app in
  // Nepali on an English phone; neither is written right to left (decision 989).
  ['expo-localization', { supportedLocales: ['en', 'ne'], supportsRTL: false }],
  // Each signed-in person's database is encrypted with SQLCipher (decision 994).
  ['expo-sqlite', { useSQLCipher: true }],
  // Inter, as on the web, named by its PostScript names so one name works on iOS and Android
  // alike (decision 994). Nepali falls back to the phone's own Devanagari font.
  [
    'expo-font',
    {
      fonts: ['Regular', 'Medium', 'SemiBold', 'Bold'].map(
        (face) => `../../packages/native/fonts/Inter-${face}.ttf`,
      ),
    },
  ],
  // A release build shrinks with R8, which keeps only what code names (decision 1085). Room's own
  // rule keeps a database's generated class but not the constructor WorkManager, under the
  // background tasks, builds it with by reflection: without the first rule every release build
  // closed at launch. Stripe's push provisioning ships apart and Mela leaves it out (1076).
  [
    'expo-build-properties',
    {
      android: {
        enableMinifyInReleaseBuilds: true,
        extraProguardRules: [
          '-keep class * extends androidx.room.RoomDatabase { <init>(); }',
          '-dontwarn com.stripe.android.pushProvisioning.**',
        ].join('\n'),
      },
    },
  ],
];

const EXPERIMENTS = {
  typedRoutes: true,
  // React Compiler memoises every component and hook at build time, so a list's rows and a
  // screen's sections re-render only when what they read changes (decision 1015).
  reactCompiler: true,
};

/** What only a paid Apple Developer team can sign: push, Apple Pay, Sign in with Apple, links. */
const PAID_ENTITLEMENTS = [
  'aps-environment',
  'com.apple.developer.in-app-payments',
  'com.apple.developer.applesignin',
  'com.apple.developer.associated-domains',
];

/**
 * The app as a free Apple ID's personal team can sign, when `APPLE_PERSONAL_TEAM` names that
 * team, so it installs on its owner's iPhone from Xcode for seven days with no paid membership
 * (decision 1074). Push, Apple Pay, Sign in with Apple and links are left out, which such a team
 * can't sign, and the bundle id gains `.personal`, so the real one stays free for Mela's paid team.
 * The app hands in Expo's `withEntitlementsPlist`, as this package doesn't depend on Expo.
 */
function forPersonalTeam(config, withEntitlementsPlist) {
  const team = process.env.APPLE_PERSONAL_TEAM;

  if (!team) {
    return config;
  }

  // First in the list, so its change runs after every other plugin has added its entitlements.
  const withoutPaid = (expo) =>
    withEntitlementsPlist(expo, (mod) => ({
      ...mod,
      modResults: Object.fromEntries(
        Object.entries(mod.modResults).filter(([key]) => !PAID_ENTITLEMENTS.includes(key)),
      ),
    }));

  return {
    ...config,
    ios: {
      ...config.ios,
      bundleIdentifier: `${config.ios.bundleIdentifier}.personal`,
      appleTeamId: team,
    },
    plugins: [withoutPaid, ...(config.plugins ?? [])],
  };
}

/** Mela's ink, light and dark: the text colour, which marks a chosen thing that isn't an action. */
const INK = { light: '#1c1c1c', dark: '#f5f5f5' };

/**
 * Android's own dialogs and controls in Mela's ink rather than AppCompat's teal (decision 1081):
 * an alert's buttons, the time dialog's, a field's cursor handles. The theme's accent is native, so
 * it can't follow the brand colour chosen at run time; ink is how the app marks a chosen thing that
 * isn't an action (doc 04). The app hands in `expo/config-plugins`, as this package doesn't depend
 * on Expo.
 */
function inkAccent({
  AndroidConfig,
  withAndroidColors,
  withAndroidColorsNight,
  withAndroidStyles,
}) {
  const colour = (value) => (mod) => ({
    ...mod,
    modResults: AndroidConfig.Colors.assignColorValue(mod.modResults, {
      name: 'colorAccent',
      value,
    }),
  });

  return (expo) =>
    withAndroidStyles(
      withAndroidColorsNight(withAndroidColors(expo, colour(INK.light)), colour(INK.dark)),
      (mod) => ({
        ...mod,
        modResults: AndroidConfig.Styles.assignStylesValue(mod.modResults, {
          add: true,
          parent: AndroidConfig.Styles.getAppThemeGroup(),
          name: 'colorAccent',
          value: '@color/colorAccent',
        }),
      }),
    );
}

module.exports = { ADAPTIVE_ICON, SHARED_PLUGINS, EXPERIMENTS, forPersonalTeam, inkAccent };
