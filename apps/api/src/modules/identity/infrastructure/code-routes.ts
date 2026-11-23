import { APIError } from 'better-auth/api';

import { isClosedEmailCodeRoute } from './email-verification.js';
import { isClosedPhoneRoute, isPlaceholderSignIn, phoneBodyOf } from './sign-in-codes.js';

/**
 * The rules on every route a code touches (decisions 761 and 1034): closed when a code would reset
 * a password or move an address, refused for a placeholder address, and a mobile written as Mela
 * texts it. A new body for the route, or null to leave it as sent.
 */
export function codeRouteBody(path: string, body: unknown): Record<string, unknown> | null {
  const fields = (typeof body === 'object' ? body : null) as Record<string, unknown> | null;

  if (isClosedEmailCodeRoute(path, fields) || isClosedPhoneRoute(path, fields)) {
    throw new APIError('NOT_FOUND');
  }

  // An address standing in for a mobile or an erased buyer can't be emailed a code, or sign in.
  if (isPlaceholderSignIn(path, fields)) {
    throw new APIError('UNPROCESSABLE_ENTITY', {
      code: 'VALIDATION_FAILED',
      message: 'Enter your email address',
    });
  }

  // A mobile is read in its field's country and must be one Mela texts (decision 454).
  return phoneBodyOf(path, fields);
}
