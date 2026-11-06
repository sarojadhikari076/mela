import { z } from 'zod';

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
