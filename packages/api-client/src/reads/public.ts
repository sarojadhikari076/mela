import { REQUEST_TIMEOUT_MS, required, unlessMissing, type ApiClient } from '../client.js';
import {
  healthControllerReady,
  publicCapabilitiesControllerDescribe,
  publicEventsControllerAvailability,
  publicEventsControllerFind,
  publicFeesControllerDescribe,
  publicInvitationsControllerRead,
  signInMethodsControllerMethods,
} from '../generated/sdk.gen.js';
import type {
  PublicAvailabilityDtoOutput,
  PublicCapabilitiesDtoOutput,
  PublicEventDtoOutput,
  PublicFeesDtoOutput,
  PublicInvitationDtoOutput,
  ReadinessDtoOutput,
} from '../generated/types.gen.js';

/** Returns null only when the API can't be reached. A 503 still carries a useful report. */
export async function getReadiness(client: ApiClient): Promise<ReadinessDtoOutput | null> {
  try {
    const { data, error } = await healthControllerReady({
      client,
      cache: 'no-store',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    // The client reports a network failure through `error`, instead of throwing.
    if (error instanceof Error) {
      return null;
    }

    return data ?? error;
  } catch {
    return null;
  }
}

const NO_SIGN_IN_METHODS = { google: false, apple: false };

/** Falls back to codes only, so the sign-in page still works when the API can't say. */
export async function getSignInMethods(
  client: ApiClient,
): Promise<{ google: boolean; apple: boolean }> {
  try {
    const { data } = await signInMethodsControllerMethods({
      client,
      cache: 'no-store',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    return data ?? NO_SIGN_IN_METHODS;
  } catch {
    return NO_SIGN_IN_METHODS;
  }
}

/** Returns null when buyers can't see the event, which isn't a failure. */
export async function getPublicEvent(
  client: ApiClient,
  slug: string,
): Promise<PublicEventDtoOutput | null> {
  return unlessMissing(
    'the event',
    await publicEventsControllerFind({
      client,
      path: { slug },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }),
  );
}

/** Returns null when there's nothing to show, which the page explains rather than failing. */
export async function getPublicAvailability(
  client: ApiClient,
  slug: string,
): Promise<PublicAvailabilityDtoOutput | null> {
  try {
    const { data } = await publicEventsControllerAvailability({
      client,
      cache: 'no-store',
      path: { slug },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    return data ?? null;
  } catch {
    return null;
  }
}

/** What production can do. A failure throws, so a cache never keeps it (decision 780). */
export async function getPublicCapabilities(
  client: ApiClient,
): Promise<PublicCapabilitiesDtoOutput> {
  return required(
    'capabilities',
    await publicCapabilitiesControllerDescribe({
      client,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }),
  );
}

/** Mela's standard fees. Null when the API can't be reached, so a page falls back to the code's. */
export async function getPublicFees(client: ApiClient): Promise<PublicFeesDtoOutput | null> {
  try {
    const { data } = await publicFeesControllerDescribe({
      client,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    return data ?? null;
  } catch {
    return null;
  }
}

/**
 * A function's public invitation (ADR 0015), which the family shares to any chat, group or post.
 * Returns null for a code that isn't one, which the page explains rather than failing.
 */
export async function getPublicInvitation(
  client: ApiClient,
  code: string,
): Promise<PublicInvitationDtoOutput | null> {
  return unlessMissing(
    'the invitation',
    await publicInvitationsControllerRead({
      client,
      path: { code },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }),
  );
}
