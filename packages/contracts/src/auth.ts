import { z } from 'zod';

import { emailInput, singleLine } from './text.js';

/** Better Auth serves its own routes here, on the API. See docs/08-api-design.md. */
export const AUTH_BASE_PATH = '/v1/auth';

export const NAME_MAX_LENGTH = 100;
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

/**
 * The most accounts one browser or phone keeps signed in at once, switched between from the account
 * menu (decisions 615 and 991). A ninth signs in, but isn't kept to switch back to.
 */
export const MAX_SIGNED_IN_ACCOUNTS = 8;

const emailSchema = emailInput();

const newPasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters`)
  .max(PASSWORD_MAX_LENGTH, `Use ${PASSWORD_MAX_LENGTH} characters or fewer`);

/** Sign-in takes whatever length an old password was, up to the longest one can now be. */
const existingPasswordSchema = z
  .string()
  .min(1, 'Enter your password')
  .max(PASSWORD_MAX_LENGTH, `Use ${PASSWORD_MAX_LENGTH} characters or fewer`);

export const signInSchema = z.object({
  email: emailSchema,
  password: existingPasswordSchema,
});

export const signUpSchema = z.object({
  name: singleLine(NAME_MAX_LENGTH).min(1, 'Enter your name'),
  email: emailSchema,
  password: newPasswordSchema,
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

/** A new password, asked twice: a reset's, and an account's first (decision 1058). */
const confirmedPassword = () =>
  z
    .object({ password: newPasswordSchema, confirmPassword: z.string() })
    .refine(({ password, confirmPassword }) => password === confirmPassword, {
      path: ['confirmPassword'],
      message: "The passwords don't match",
    });

export const resetPasswordSchema = confirmedPassword();

/** What Security's form checks. The API checks the same rules on `/change-password`. */
export const changePasswordSchema = z
  .object({
    currentPassword: existingPasswordSchema.min(1, 'Enter your current password'),
    password: newPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine(({ password, confirmPassword }) => password === confirmPassword, {
    path: ['confirmPassword'],
    message: "The passwords don't match",
  })
  .refine(({ password, currentPassword }) => password !== currentPassword, {
    path: ['password'],
    message: 'Choose a password you’re not using now',
  });

/** The body Better Auth's `/change-password` takes, as the API checks it. */
export const changePasswordRequestSchema = z
  .object({
    currentPassword: existingPasswordSchema,
    newPassword: newPasswordSchema,
  })
  .refine(({ newPassword, currentPassword }) => newPassword !== currentPassword, {
    path: ['newPassword'],
    message: 'Choose a password you’re not using now',
  });

/**
 * A first password for an account made by a code (decision 1058), which it needs before it owns an
 * organisation, joins a team or holds a Mela role. The form asks twice, as a reset does.
 */
export const setPasswordSchema = confirmedPassword();

/** The body of `POST /v1/me/password`: the password alone, checked against the same rules. */
export const setPasswordRequestSchema = z.strictObject({ password: newPasswordSchema });

/** The refusal an account made by a code meets at a team role, until it has a lasting way in. */
export const SIGN_IN_METHOD_NEEDED = 'SIGN_IN_METHOD_NEEDED';

/**
 * What that refusal carries: whether a password can be set here. An account made by a mobile has
 * no real address to sign in with, so it can't, and makes its business account with an email.
 */
export const signInMethodNeededSchema = z.object({ canSetPassword: z.boolean() });

export type SignInMethodNeeded = z.infer<typeof signInMethodNeededSchema>;

/** A refusal as the API client gives one: its code, and its own details. */
type RefusalArgs = { code: string | null; meta: unknown };

/** The refusal's details when a call met it, else null. Read loosely: a body may be anything. */
export function signInMethodNeededOf(problem: RefusalArgs): SignInMethodNeeded | null {
  if (problem.code !== SIGN_IN_METHOD_NEEDED) {
    return null;
  }

  const parsed = signInMethodNeededSchema.safeParse(problem.meta);

  return parsed.success ? parsed.data : { canSetPassword: false };
}

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type SetPasswordInput = z.infer<typeof setPasswordSchema>;
export type SetPasswordRequest = z.infer<typeof setPasswordRequestSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type SignInInput = z.infer<typeof signInSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;

/** Doc 09: these roles can move money or change the team, so a password alone isn't enough. */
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

export const confirmPasswordSchema = z.object({
  password: existingPasswordSchema,
});

export type TotpCodeInput = z.input<typeof totpCodeSchema>;
export type BackupCodeInput = z.input<typeof backupCodeSchema>;
export type ConfirmPasswordInput = z.infer<typeof confirmPasswordSchema>;
