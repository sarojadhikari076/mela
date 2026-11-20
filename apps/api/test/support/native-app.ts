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
