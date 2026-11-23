import {
  AUTH_BASE_PATH,
  STOREFRONT_SIGNED_IN_COOKIE,
  type AuthFailure,
  type LookupContactInput,
} from '@mela/contracts';
import { z } from 'zod';

/** Said on the window when a call may have signed this browser in or out, for the header. */
export const SIGNED_IN_CHANGED = 'mela:signed-in-changed';

/** What Better Auth answers: its data, or why not (decision 1034's codes among them). */
export type AuthAnswer = { data: unknown; error: AuthFailure | null };

const failureSchema = z.object({ code: z.string().optional() });

/**
 * One of Better Auth's own routes, through this app's `/v1`, which the proxy names as the
 * storefront's (decision 1046), so the session cookie it sets is the storefront's alone. Plain
 * `fetch` rather than Better Auth's client, which the storefront has no other use for (doc 11's
 * budget).
 */
async function authCall(path: string, body?: object): Promise<AuthAnswer> {
  const response = await fetch(`${AUTH_BASE_PATH}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'same-origin',
    cache: 'no-store',
  });
  const data: unknown = await response.json().catch(() => null);

  if (response.ok) {
    if (body !== undefined) {
      // Signing in or out may have set or cleared the hint; the header reads it again.
      window.dispatchEvent(new Event(SIGNED_IN_CHANGED));
    }

    return { data, error: null };
  }

  return {
    data: null,
    error: { status: response.status, code: failureSchema.safeParse(data).data?.code },
  };
}

/** A code to the address or the mobile: the same answer whether it has an account or not. */
export function sendSignInCode(contact: LookupContactInput): Promise<AuthAnswer> {
  return 'email' in contact
    ? authCall('/email-otp/send-verification-otp', { email: contact.email, type: 'sign-in' })
    : authCall('/phone-number/send-otp', { phoneNumber: contact.phone, country: contact.country });
}

/** Signs in, or up, with the code. A team's account or one with two-step is refused (1034). */
export function signInWithCode(contact: LookupContactInput, code: string): Promise<AuthAnswer> {
  return 'email' in contact
    ? authCall('/sign-in/email-otp', { email: contact.email, otp: code })
    : authCall('/phone-number/verify', {
        phoneNumber: contact.phone,
        country: contact.country,
        code,
      });
}

const twoStepSchema = z.object({ twoFactorRedirect: z.literal(true) });

/** The password; for an account with two-step on, the answer asks for its code next. */
export async function signInWithPassword(
  email: string,
  password: string,
): Promise<AuthAnswer & { needsTwoStep: boolean }> {
  const answer = await authCall('/sign-in/email', { email, password });

  return { ...answer, needsTwoStep: twoStepSchema.safeParse(answer.data).success };
}

/** An authenticator's six digits, or else one of the account's backup codes. */
export function verifyTwoStep(code: string): Promise<AuthAnswer> {
  return /^\d{6}$/.test(code)
    ? authCall('/two-factor/verify-totp', { code })
    : authCall('/two-factor/verify-backup-code', { code });
}

const sessionSchema = z.object({
  user: z.object({ name: z.string(), email: z.string() }),
});

export type BuyerSession = z.infer<typeof sessionSchema>;

/** Who is signed in to the storefront, or null. Thrown only when Mela can't be reached. */
export async function readBuyerSession(): Promise<BuyerSession | null> {
  const { data, error } = await authCall('/get-session');

  if (error !== null) {
    throw new Error(`The session couldn't be read (${String(error.status)})`);
  }

  const parsed = sessionSchema.safeParse(data);

  return parsed.success ? parsed.data : null;
}

export function signOutBuyer(): Promise<AuthAnswer> {
  return authCall('/sign-out', {});
}

export function saveBuyerName(name: string): Promise<AuthAnswer> {
  return authCall('/update-user', { name });
}

/**
 * Whether this browser holds the storefront's session, from the hint the API sets beside it
 * (decision 1046). Only a guess for the header: the session itself decides what opens.
 */
export function hasSignedInHint(cookies: string): boolean {
  return cookies.split(';').some((pair) => pair.trim() === `${STOREFRONT_SIGNED_IN_COOKIE}=1`);
}

/**
 * One of this site's own pages: a single slash, then no second slash or backslash, and nothing a
 * browser strips or reads as a separator anywhere in it (decision 1063). `/\t/evil.example` once
 * passed, and a browser drops the tab and goes to `//evil.example`.
 */
const isOwnPage = (next: string) => /^\/(?![/\\])/.test(next) && !/[\s\\\p{Cc}]/u.test(next);

/** An address a sign-in may return to: one of this site's own pages, never another site. */
export function returnPath(next: string | null): string {
  return next !== null && isOwnPage(next) ? next : '/account';
}
