import { NAME_MAX_LENGTH, singleLine } from '@mela/contracts';
import { z } from 'zod';

/**
 * A person's name as `PATCH /v1/me` takes it, made where the words are known, because a schema's
 * own message beats any error map. Asked on the profile form and, for a new account, right after
 * its first code (ADR 0015).
 */
export function nameSchemaWith(message: string) {
  return z.object({ name: singleLine(NAME_MAX_LENGTH).min(1, message) });
}
