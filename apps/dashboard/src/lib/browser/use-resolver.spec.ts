import {
  backupCodeSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
} from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import { validationKeyFor } from './use-resolver';

const long = (length: number) => 'a'.repeat(length);

/**
 * Decision 442. A form's errors are said in the account's language by finding the schema's English
 * among the `validation` messages, so every message these forms can meet has to be there; one the
 * contracts reword falls back to English, and fails here first.
 */
describe('the validation messages', () => {
  it('cover every refusal of the sign-in, sign-up, password and backup-code forms', () => {
    const refused = [
      signInSchema.safeParse({ email: '', password: '' }),
      signUpSchema.safeParse({ name: '', email: 'not an email', password: 'short' }),
      signUpSchema.safeParse({ name: long(101), email: 'a@example.com', password: long(129) }),
      forgotPasswordSchema.safeParse({ email: '' }),
      resetPasswordSchema.safeParse({ password: long(12), confirmPassword: 'different' }),
      changePasswordSchema.safeParse({
        currentPassword: '',
        password: long(12),
        confirmPassword: long(12),
      }),
      changePasswordSchema.safeParse({
        currentPassword: long(12),
        password: long(12),
        confirmPassword: long(12),
      }),
      backupCodeSchema.safeParse({ code: 'nope' }),
    ].flatMap((result) =>
      result.success ? [] : result.error.issues.map(({ message }) => message),
    );

    expect(refused.length).toBeGreaterThan(9);
    expect(refused.filter((message) => validationKeyFor(message) === undefined)).toEqual([]);
  });
});
