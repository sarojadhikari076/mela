import { z } from 'zod';

import { orNull } from './nullable.js';

/** What kind of thing a session was signed in on, for the icon beside it. */
export const DEVICE_KINDS = ['desktop', 'phone', 'tablet'] as const;

export type DeviceKind = (typeof DEVICE_KINDS)[number];

/**
 * One place someone is signed in, as Account › Security lists it (decision 843). It carries an id
 * and never the session's token: a token in the page would be a key that outlives revoking it.
 */
export const signedInDeviceSchema = z.object({
  id: z.uuid(),
  /** "Chrome", "Safari": null for a browser the API doesn't recognise. */
  browser: orNull(z.string()),
  /** "macOS", "Android": null when the browser doesn't say. */
  os: orNull(z.string()),
  kind: z.enum(DEVICE_KINDS),
  signedInAt: z.iso.datetime(),
  /** When the session was last renewed, which Better Auth does once a day at most. */
  lastActiveAt: z.iso.datetime(),
  /** The session this request came from, which Sign out ends rather than this list. */
  isCurrent: z.boolean(),
});

export const signedInDeviceListSchema = z.object({ items: z.array(signedInDeviceSchema) });

export type SignedInDevice = z.infer<typeof signedInDeviceSchema>;
export type SignedInDeviceList = z.infer<typeof signedInDeviceListSchema>;
