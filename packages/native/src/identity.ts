import type { NativeApp, NativeAppClient } from '@mela/contracts';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Who is calling the API (decision 975): the app, its version as `app.config.ts` sets it, and the
 * platform. Sent on every request, so the API can log it and turn away a version too old to serve.
 */
export function clientIdentity(app: NativeApp): NativeAppClient {
  return {
    app,
    version: Constants.expoConfig?.version ?? '0.0.0',
    platform: Platform.OS === 'ios' ? 'ios' : 'android',
  };
}
