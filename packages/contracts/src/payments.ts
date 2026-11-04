import { z } from 'zod';

/** Doc 03 keeps payouts with the owner. Stripe asks for the legal identity of whoever connects. */
export const PAYOUT_READER_ROLES = ['owner', 'admin', 'finance'] as const;
export const PAYOUT_EDITOR_ROLES = ['owner'] as const;

export const PAYOUT_STATUSES = [
  'NOT_CONNECTED',
  'ACTION_NEEDED',
  'IN_REVIEW',
  'ACTIVE',
  /** Closed by the organiser, or TicketPulse disconnected. Connecting again makes a new account. */
  'DISCONNECTED',
] as const;

export const payoutAccountSchema = z.object({
  status: z.enum(PAYOUT_STATUSES),
  /** Active accounts can still owe Stripe something, with a deadline before it stops them. */
  detailsDue: z.boolean(),
  /** False when this server has no Stripe keys, so nothing can be connected yet. */
  isAvailable: z.boolean(),
});

export const onboardingLinkSchema = z.object({ url: z.url() });

export type PayoutStatus = (typeof PAYOUT_STATUSES)[number];
export type PayoutAccount = z.infer<typeof payoutAccountSchema>;
export type OnboardingLink = z.infer<typeof onboardingLinkSchema>;
