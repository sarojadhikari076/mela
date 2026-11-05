import { z } from 'zod';

const uuidSchema = z.uuid();

/** Ids arrive in addresses and files, so anything that isn't one is treated as not found. */
export function isUuid(value: string | null | undefined): boolean {
  return uuidSchema.safeParse(value).success;
}
