import type { SocialProvider } from '@mela/contracts';

/** How an account can sign in besides a code: its password, and Google or Apple. */
export type SignInMethods = {
  password: boolean;
  providers: readonly SocialProvider[];
  email: string;
};

/**
 * The address an account made by a mobile is given, or an erased buyer's: `.invalid` is reserved
 * (RFC 2606), so nothing is ever delivered to it, and nobody signs in with it.
 */
export function isStandInAddress(email: unknown): boolean {
  return typeof email === 'string' && /\.invalid$/i.test(email.trim());
}

/**
 * Whether an account has a way in that isn't a code (decision 1058). A team's account must:
 * the dashboard, the door and Mela Business sign in by password or Google and Apple, never by code,
 * and a code from an inbox or a phone must never stand in for a password and a second factor.
 */
export function hasLastingSignIn({ password, providers }: SignInMethods): boolean {
  return password || providers.length > 0;
}

/** A first password can be set only by an account with a real address to sign in with. */
export function canSetFirstPassword(methods: SignInMethods): boolean {
  return !methods.password && !isStandInAddress(methods.email);
}
