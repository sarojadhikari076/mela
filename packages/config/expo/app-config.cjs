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
];

const EXPERIMENTS = {
  typedRoutes: true,
  // React Compiler memoises every component and hook at build time, so a list's rows and a
  // screen's sections re-render only when what they read changes (decision 1015).
  reactCompiler: true,
};

module.exports = { ADAPTIVE_ICON, SHARED_PLUGINS, EXPERIMENTS };
