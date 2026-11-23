import { NATIVE_APP_HEADER } from '@mela/contracts';
import type { Test } from 'supertest';

/** Mela Business on an iPhone, as it names itself on every call (decisions 975 and 985). */
export const APP = 'business/0.1.0 (ios)';

/** The app's scheme, which Better Auth's Expo plugin sends in place of an `Origin`. */
export const APP_ORIGIN = 'melabusiness://';

/** A request as the Expo client sends it: no `Origin`, the app named, its scheme for Better Auth. */
export function fromTheApp(test: Test): Test {
  return test.set(NATIVE_APP_HEADER, APP).set('expo-origin', APP_ORIGIN);
}

/** Mela, the buyers' app, on an iPhone (decision 1034's sign-in by code). */
export const MELA_APP = 'mobile/0.1.0 (ios)';

export const MELA_ORIGIN = 'mela://';

/** A request from Mela as its Expo client sends one. */
export function fromMela(test: Test): Test {
  return test.set(NATIVE_APP_HEADER, MELA_APP).set('expo-origin', MELA_ORIGIN);
}
