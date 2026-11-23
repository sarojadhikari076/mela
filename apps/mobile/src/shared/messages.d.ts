import type { Language } from '@mela/contracts';

import type en from '../../messages/en.json';

/**
 * English is the source of every message, so a key used in code and missing from it fails the
 * typecheck, as in the door app. `messages.test.ts` holds Nepali to the same keys, values and tags.
 */
declare module 'use-intl' {
  // An interface, because only an interface merges with use-intl's own declaration.
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
  interface AppConfig {
    Locale: Language;
    Messages: typeof en;
  }
}
