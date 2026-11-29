import { z } from 'zod';

import { emailInput } from './text.js';

/** Better Auth serves its own routes here, on the API. See docs/08-api-design.md. */
export const AUTH_BASE_PATH = '/v1/auth';

export const NAME_MAX_LENGTH = 100;

/**
 * The most accounts one browser or phone keeps signed in at once, switched between from the account
 * menu (decisions 615 and 991). A ninth signs in, but isn't kept to switch back to.
 */
export const MAX_SIGNED_IN_ACCOUNTS = 8;

/**
 * How a session was signed in (ADR 0015): a code emailed or texted (or the link beside it), or
 * Google or Apple. Nobody signs in with a password.
 */
export const SESSION_METHODS = ['CODE', 'GOOGLE', 'APPLE'] as const;

export type SessionMethod = (typeof SESSION_METHODS)[number];

/** Protected work for an account with no authenticator app yet: it sets one up first. */
export const TWO_FACTOR_REQUIRED = 'TWO_FACTOR_REQUIRED';

/** A code's session must pass the authenticator app before protected work (ADR 0015). */
export const TWO_STEP_NEEDED = 'TWO_STEP_NEEDED';

/** The address, and the code it was sent, read from a sign-in link's fragment (ADR 0015). */
export const signInLinkSchema = z.object({
  email: emailInput(),
  code: z.string().regex(/^\d{6}$/),
});

export type SignInLink = z.infer<typeof signInLinkSchema>;

/** The fragment a sign-in link carries, so neither the address nor the code reaches a server. */
export function signInLinkFragment({ email, code }: SignInLink): string {
  return new URLSearchParams({ email, code }).toString();
}

/** A sign-in link's fragment read back, or null when it isn't one. */
export function signInLinkOf(fragment: string): SignInLink | null {
  const params = new URLSearchParams(fragment.replace(/^#/, ''));
  const parsed = signInLinkSchema.safeParse({
    email: params.get('email') ?? '',
    code: params.get('code') ?? '',
  });

  return parsed.success ? parsed.data : null;
}

/** Doc 09: these roles can move money or change the team, so a code alone isn't enough. */
export const TWO_FACTOR_ROLES = ['owner', 'admin', 'finance'] as const;

export const SOCIAL_PROVIDERS = ['google', 'apple'] as const;

export type SocialProvider = (typeof SOCIAL_PROVIDERS)[number];

/** Which buttons the sign-in page shows. A provider with no credentials on the API is hidden. */
export const signInMethodsSchema = z.object({ google: z.boolean(), apple: z.boolean() });

export type SignInMethods = z.infer<typeof signInMethodsSchema>;

/** Spaces are allowed, because people copy codes as the app shows them. */
export const totpCodeSchema = z.object({
  code: z
    .string()
    .transform((code) => code.replace(/\s/g, ''))
    .pipe(z.string().regex(/^\d{6}$/, 'Enter the 6-digit code from your app')),
});

/** Better Auth's backup codes are ten letters and digits, shown with a dash in the middle. */
export const backupCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^[A-Za-z\d]{5}-?[A-Za-z\d]{5}$/, 'Enter one of your backup codes, like abcde-12345')
    .transform((code) => (code.includes('-') ? code : `${code.slice(0, 5)}-${code.slice(5)}`)),
});

export type TotpCodeInput = z.input<typeof totpCodeSchema>;
export type BackupCodeInput = z.input<typeof backupCodeSchema>;
