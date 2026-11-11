import * as contracts from '@mela/contracts';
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

/** The parts of a Zod 4 schema's definition that can hold another schema. */
const CHILDREN = ['innerType', 'in', 'out', 'element', 'left', 'right', 'keyType', 'valueType'];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isSaying = (value: unknown): value is (issue: object) => unknown =>
  typeof value === 'function';

const listOf = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

/** A schema's or check's own message, which Zod 4 keeps as an `error` function on its definition. */
function messageOf(part: unknown): string | undefined {
  const definition = isRecord(part) && isRecord(part._zod) ? part._zod.def : undefined;
  const error = isRecord(definition) ? definition.error : undefined;

  if (!isSaying(error)) {
    return undefined;
  }

  const said = error({});

  return typeof said === 'string' ? said : undefined;
}

/** Every message written into the schemas reachable from `roots`, each once. */
function schemaMessages(roots: unknown[]): Set<string> {
  const seen = new Set<unknown>();
  const messages = new Set<string>();
  const queue = [...roots];

  while (queue.length > 0) {
    const schema = queue.pop();

    if (!isRecord(schema) || !isRecord(schema._zod) || seen.has(schema)) {
      continue;
    }

    seen.add(schema);
    const definition = isRecord(schema._zod.def) ? schema._zod.def : {};
    for (const said of [schema, ...listOf(definition.checks)].map(messageOf)) {
      if (said !== undefined) {
        messages.add(said);
      }
    }

    queue.push(...CHILDREN.map((name) => definition[name]));
    queue.push(...listOf(definition.options), ...listOf(definition.items));
    queue.push(...(isRecord(definition.shape) ? Object.values(definition.shape) : []));
  }

  return messages;
}

/**
 * Decision 442. A form's errors are said in the account's language by finding the schema's English
 * among the `validation` messages, so every message the shared schemas write has to be there; one
 * the contracts add or reword falls back to English, and fails here first.
 */
describe('the validation messages', () => {
  it('cover every message the shared schemas can write', () => {
    const roots = Object.values(contracts).flatMap((value: unknown) =>
      isRecord(value) && !isRecord(value._zod) ? [value, ...Object.values(value)] : [value],
    );
    const messages = [...schemaMessages(roots)];

    expect(messages.length).toBeGreaterThan(90);
    expect(messages.filter((message) => validationKeyFor(message) === undefined)).toEqual([]);
  });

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

  it('carries the number a limit writes, so it can be said in Nepali digits', () => {
    expect(validationKeyFor('Use 128 characters or fewer')).toEqual({
      key: 'charactersOrFewer',
      values: { count: 128 },
    });
    expect(validationKeyFor('Use at least 12 characters')).toEqual({
      key: 'atLeastCharacters',
      values: { count: 12 },
    });
    expect(validationKeyFor('Use many characters or fewer')).toBeUndefined();
  });
});
