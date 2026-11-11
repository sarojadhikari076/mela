import type { Language } from '@mela/contracts';

import type { Messages as DashboardMessages } from './messages';

/**
 * English is the source of every message, so a key used in code and missing from it fails the
 * build. `messages.spec.ts` holds Nepali to the same keys and placeholders.
 */
declare module 'next-intl' {
  // An interface, because only an interface merges with next-intl's own declaration.
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
  interface AppConfig {
    Locale: Language;
    Messages: DashboardMessages;
  }
}
