import type { Language } from '@mela/contracts';

import enBookings from '../../messages/en/bookings.json';
import enContacts from '../../messages/en/contacts.json';
import enCore from '../../messages/en/core.json';
import enEvents from '../../messages/en/events.json';
import enFamily from '../../messages/en/family.json';
import enFunctions from '../../messages/en/functions.json';
import enMoney from '../../messages/en/money.json';
import enOrders from '../../messages/en/orders.json';
import enPayouts from '../../messages/en/payouts.json';
import enSettings from '../../messages/en/settings.json';
import enShared from '../../messages/en/shared.json';
import enValidation from '../../messages/en/validation.json';
import enVenue from '../../messages/en/venue.json';
import neBookings from '../../messages/ne/bookings.json';
import neContacts from '../../messages/ne/contacts.json';
import neCore from '../../messages/ne/core.json';
import neEvents from '../../messages/ne/events.json';
import neFamily from '../../messages/ne/family.json';
import neFunctions from '../../messages/ne/functions.json';
import neMoney from '../../messages/ne/money.json';
import neOrders from '../../messages/ne/orders.json';
import nePayouts from '../../messages/ne/payouts.json';
import neSettings from '../../messages/ne/settings.json';
import neShared from '../../messages/ne/shared.json';
import neValidation from '../../messages/ne/validation.json';
import neVenue from '../../messages/ne/venue.json';

/**
 * The dashboard's words, one file per area (decision 442): `core` is the frame, sign-in and Home;
 * `shared` the lists, forms and pages every area uses; `validation` the shared schemas' messages;
 * then one per area of the product. A namespace lives in one file, which `messages.spec.ts` checks,
 * so areas are translated apart and a merge never meets the same key twice.
 */
export const MESSAGE_FILES = {
  en: {
    core: enCore,
    shared: enShared,
    validation: enValidation,
    events: enEvents,
    orders: enOrders,
    payouts: enPayouts,
    settings: enSettings,
    venue: enVenue,
    bookings: enBookings,
    money: enMoney,
    family: enFamily,
    functions: enFunctions,
    contacts: enContacts,
  },
  ne: {
    core: neCore,
    shared: neShared,
    validation: neValidation,
    events: neEvents,
    orders: neOrders,
    payouts: nePayouts,
    settings: neSettings,
    venue: neVenue,
    bookings: neBookings,
    money: neMoney,
    family: neFamily,
    functions: neFunctions,
    contacts: neContacts,
  },
} as const;

/** English, the source: every key the code uses has to be in it, or the build fails. */
export const en = {
  ...enCore,
  ...enShared,
  ...enValidation,
  ...enEvents,
  ...enOrders,
  ...enPayouts,
  ...enSettings,
  ...enVenue,
  ...enBookings,
  ...enMoney,
  ...enFamily,
  ...enFunctions,
  ...enContacts,
};

export type Messages = typeof en;

/** Read on the server only: a client component gets its words from the provider. */
export const MESSAGES: Record<Language, Messages> = {
  en,
  ne: {
    ...neCore,
    ...neShared,
    ...neValidation,
    ...neEvents,
    ...neOrders,
    ...nePayouts,
    ...neSettings,
    ...neVenue,
    ...neBookings,
    ...neMoney,
    ...neFamily,
    ...neFunctions,
    ...neContacts,
  },
};
