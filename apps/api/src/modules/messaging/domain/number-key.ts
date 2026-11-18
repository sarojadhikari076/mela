import { createHmac } from 'node:crypto';

/**
 * A phone number as a Redis key's part: keyed by Mela's secret, so Redis never holds a number and
 * nobody can work one back from a key. `purpose` keeps one allowance's keys apart from another's.
 */
export function numberKey(secret: string, purpose: string, phone: string): string {
  return createHmac('sha256', secret).update(`${purpose}:${phone}`).digest('base64url');
}
