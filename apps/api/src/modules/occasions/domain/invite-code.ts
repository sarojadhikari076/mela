import { randomBytes } from 'node:crypto';

/** 64 bits, as eleven URL-safe characters: past guessing, and short enough for any chat. */
const CODE_BYTES = 8;

/** A function's public invitation's code (ADR 0015), drawn afresh each time it is asked for. */
export function newInviteCode(): string {
  return randomBytes(CODE_BYTES).toString('base64url');
}

/** Whether a code could be one: what a link carries, read before the database is asked. */
export function looksLikeInviteCode(code: string): boolean {
  return /^[\w-]{11}$/.test(code);
}
