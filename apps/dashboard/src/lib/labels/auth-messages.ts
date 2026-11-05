/**
 * What Better Auth puts in `?error=` when it sends someone back from Google or Apple. Anything
 * else gets the general message, because the codes are for developers.
 */
const PROVIDER_MESSAGES: Record<string, string> = {
  account_not_linked:
    'An account with this email already uses a password. Sign in with it, then connect this provider under Security.',
  email_does_not_match:
    "That account's email doesn't match yours. Choose the one with the same email address.",
  account_already_linked_to_different_user:
    'That account is already connected to someone else on TicketPulse.',
  access_denied: 'Sign-in was cancelled, so nothing changed.',
  state_not_found: 'That sign-in took too long, or started in another tab. Try again.',
  state_mismatch: 'That sign-in took too long, or started in another tab. Try again.',
};

const PROVIDER_FAILED = "We couldn't sign you in with that account. Try again, or use your email.";

export function providerErrorMessage(code: string | undefined): string | null {
  if (!code) {
    return null;
  }

  return PROVIDER_MESSAGES[code] ?? PROVIDER_FAILED;
}
