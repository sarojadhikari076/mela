import { z } from 'zod';

const uuidSchema = z.uuid();

/** Ids arrive in addresses and files, so anything that isn't one is treated as not found. */
export function isUuid(value: string | null | undefined): boolean {
  return uuidSchema.safeParse(value).success;
}

const READABLE_CODE_LENGTH = 8;

/**
 * A code a person can read out for a record with no code of its own, such as a booking on a
 * receipt or a payout on a bank transfer: the last eight characters of its UUIDv7, which are
 * random, upper-cased. Never the first eight, which are a timestamp and repeat for everything made
 * in the same minute (decision 739).
 */
export function readableCode(id: string): string {
  return id.replaceAll('-', '').slice(-READABLE_CODE_LENGTH).toUpperCase();
}
