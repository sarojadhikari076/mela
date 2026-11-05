/**
 * What both apps do with a Better Auth reply. The client returns an API failure in `error`, but it
 * throws when the network fails, so every call site needs the same two branches. Both apps had
 * their own copy of these three, and they had already drifted.
 *
 * The messages are not here: the dashboard and the door app word them differently on purpose,
 * because one is read at a desk and the other at a gate with no signal.
 */
export type AuthFailure = { code?: string; status: number };

export type AuthMessages = {
  /** By Better Auth's error code. Anything not listed gets `unreachable`. */
  byCode: Record<string, string>;
  /** Also used when the call throws, because then there is no code to go on. */
  unreachable: string;
  /** 429, which Better Auth answers with no code of its own. */
  tooManyAttempts: string;
};

export function authFailureMessage(error: AuthFailure, messages: AuthMessages): string {
  if (error.status === 429) {
    return messages.tooManyAttempts;
  }

  return (error.code && messages.byCode[error.code]) ?? messages.unreachable;
}

export type AuthResult<Data> = { ok: true; data: Data } | { ok: false; message: string };

/** Runs a call and returns its data, or what to tell the person. */
export async function runAuthCallFor<Data>(
  call: () => Promise<{ data: Data | null; error: AuthFailure | null }>,
  messages: AuthMessages,
): Promise<AuthResult<Data>> {
  try {
    const { data, error } = await call();

    if (error || data === null) {
      return {
        ok: false,
        message: error ? authFailureMessage(error, messages) : messages.unreachable,
      };
    }

    return { ok: true, data };
  } catch {
    return { ok: false, message: messages.unreachable };
  }
}

/** For calls whose answer doesn't matter: null means it worked. */
export async function runAuthCallWith(
  call: () => Promise<{ error: AuthFailure | null }>,
  messages: AuthMessages,
): Promise<string | null> {
  try {
    const { error } = await call();

    return error ? authFailureMessage(error, messages) : null;
  } catch {
    return messages.unreachable;
  }
}
