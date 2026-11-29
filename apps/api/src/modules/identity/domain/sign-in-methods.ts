/**
 * The address an account made by a mobile is given, or an erased buyer's: `.invalid` is reserved
 * (RFC 2606), so nothing is ever delivered to it, and nobody signs in with it.
 */
export function isStandInAddress(email: unknown): boolean {
  return typeof email === 'string' && /\.invalid$/i.test(email.trim());
}
