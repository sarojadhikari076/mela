import { randomBytes } from 'node:crypto';

import type { BlessingStatus, BookingStatus } from '@mela/contracts';

/**
 * A function's page from abroad can be open once the family has agreed it, before its day and
 * after. A hold isn't agreed yet, and a cancelled function has nothing to watch or bless.
 */
export function isShowable(status: BookingStatus): boolean {
  return status === 'CONFIRMED' || status === 'COMPLETED';
}

/**
 * The page's link key (decision 959): 16 random bytes, base64url, 22 characters, so the link is
 * the only way to the page. Not the booking's id, which is time-ordered and is the family page's.
 */
export function newPageKey(): string {
  return randomBytes(16).toString('base64url');
}

/** Where a host's QR image waits to be checked, in the private uploads bucket. */
export const qrUploadKey = (organizationId: string, pageId: string, uploadId: string) =>
  `${organizationId}/abroad/${pageId}/${uploadId}`;

/** Where it is published once re-encoded, in the public bucket (decision 963). */
export const qrImageKey = (organizationId: string, pageId: string, uploadId: string) =>
  `${organizationId}/abroad/${pageId}/${uploadId}.webp`;

/** A blessing as the host's list orders it. */
export type Ordered = { status: BlessingStatus; createdAt: Date };

/**
 * Waiting blessings first, the oldest at the top so they're answered in turn; then the rest, the
 * newest first.
 */
export function forTheHost<Blessing extends Ordered>(blessings: readonly Blessing[]): Blessing[] {
  const waiting = blessings
    .filter(({ status }) => status === 'PENDING')
    .toSorted((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const decided = blessings
    .filter(({ status }) => status !== 'PENDING')
    .toSorted((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  return [...waiting, ...decided];
}
