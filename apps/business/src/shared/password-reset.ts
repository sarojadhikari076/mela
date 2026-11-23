import {
  authFailureMessage,
  runAuthCallWith,
  type AuthFailure,
  type AuthMessages,
} from '@mela/contracts';

type Answer = { error: AuthFailure | null };
type ResetLinkArgs = { email: string };
type ResetArgs = { token: string; newPassword: string };

/** The parts of Better Auth's client a forgotten password uses, so tests can stand in for it. */
export type PasswordResetAuth = {
  requestPasswordReset: (body: ResetLinkArgs) => Promise<Answer>;
  resetPassword: (body: ResetArgs) => Promise<Answer>;
};

/** The token from the email's link, and the password chosen with it. */
export type NewPasswordArgs = { token: string; password: string };

/**
 * Asks the API to email a link for choosing a new password (decision 253). It answers the same
 * for an address nobody has, so the screen says the same either way. Null once it's asked.
 */
export function requestPasswordReset(
  auth: PasswordResetAuth,
  email: string,
  messages: AuthMessages,
): Promise<string | null> {
  return runAuthCallWith(() => auth.requestPasswordReset({ email }), messages);
}

/** `isExpired`: the link was used or is older than 30 minutes, so only a new one will do. */
export type ResetResult = { problem: string | null; isExpired: boolean };

/** Sets the new password with the token from the email's link, which signs out every device. */
export async function resetPassword(
  auth: PasswordResetAuth,
  { token, password }: NewPasswordArgs,
  messages: AuthMessages,
): Promise<ResetResult> {
  try {
    const { error } = await auth.resetPassword({ token, newPassword: password });

    return error
      ? { problem: authFailureMessage(error, messages), isExpired: error.code === 'INVALID_TOKEN' }
      : { problem: null, isExpired: false };
  } catch {
    return { problem: messages.unreachable, isExpired: false };
  }
}
