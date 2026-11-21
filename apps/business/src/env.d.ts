// Expo's ambient types (`process.env.EXPO_PUBLIC_*`, asset imports). `expo-env.d.ts` says the same
// but is generated and git-ignored, so a clean checkout type-checks through this one.
/// <reference types="expo/types" />

/** A sound bundled with the app, which Metro hands over as an asset id (the door's verdicts, 1007). */
declare module '*.wav' {
  const source: number;
  export default source;
}
