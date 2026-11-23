import {
  markPayoutFailedSchema,
  markPayoutPaidSchema,
  markRefundFailedSchema,
  markRefundSentSchema,
  platformReasonTextSchema,
} from '@mela/contracts';
import type { z } from 'zod';

/** Everything the console's staff do to a listing, a refund or a payout (decision 1029). */
export const CONSOLE_ACTIONS = [
  'list',
  'unlist',
  'takeDown',
  'restore',
  'refundSent',
  'refundFailed',
  'payoutApprove',
  'payoutPaid',
  'payoutFailed',
  'payoutCancel',
] as const;

export type ConsoleAction = (typeof CONSOLE_ACTIONS)[number];

/**
 * One action as the dashboard words it: a question naming what it's about, what follows, the
 * button that does it, and what it says once done. One that needs a reason or a reference opens
 * a sheet that asks for it, checked by the API's own rule; one that doesn't asks a plain yes. Its
 * call to the API is apart, in `console-calls.ts`.
 */
export type ActionCopy = {
  /** Its line in a row's menu. */
  label: string;
  title: (subject: string) => string;
  body: string;
  confirm: string;
  done: (subject: string) => string;
  isDestructive: boolean;
  /** What the sheet asks for, and the API's rule for it; none for a plain yes. */
  reason?: {
    label: string;
    hint?: string;
    rule: z.ZodType<string>;
    /** A bank's or a wallet's reference, typed as given, rather than a sentence. */
    isReference?: boolean;
  };
};

const reasonRule = platformReasonTextSchema;

export const ACTIONS: Record<ConsoleAction, ActionCopy> = {
  list: {
    label: 'List on Mela',
    title: (name) => `List ${name} on Mela?`,
    body: 'It appears in Mela’s own listings and search. Its own link works either way.',
    confirm: 'List on Mela',
    done: (name) => `${name} is listed`,
    isDestructive: false,
  },
  unlist: {
    label: 'Don’t list',
    title: (name) => `Don’t list ${name}?`,
    body: 'Its link keeps working and it stays on sale. It just won’t appear in Mela’s own listings.',
    confirm: 'Don’t list',
    done: (name) => `${name} won’t be listed`,
    isDestructive: false,
    reason: {
      label: 'Why',
      hint: 'For the log, such as “Duplicate of another listing”.',
      rule: reasonRule,
    },
  },
  takeDown: {
    label: 'Take down',
    title: (name) => `Take down ${name}?`,
    body: 'Its page goes, and nobody can buy. Tickets already sold still scan at the door. The organiser sees your reason.',
    confirm: 'Take down',
    done: (name) => `${name} is taken down`,
    isDestructive: true,
    reason: {
      label: 'Why',
      hint: 'Such as “Reported as a counterfeit listing”.',
      rule: reasonRule,
    },
  },
  restore: {
    label: 'Restore',
    title: (name) => `Restore ${name}?`,
    body: 'Its page comes back, and it goes on sale again if it’s still published.',
    confirm: 'Restore',
    done: (name) => `${name} is restored`,
    isDestructive: false,
  },
  refundSent: {
    label: 'Mark sent',
    title: (subject) => `Sent ${subject}?`,
    body: 'Send it back from the wallet’s merchant portal first, then enter the reference the wallet gave the refund.',
    confirm: 'It’s sent',
    done: () => 'Marked sent',
    isDestructive: false,
    reason: {
      label: 'The wallet’s reference for the refund',
      rule: markRefundSentSchema.shape.reference,
      isReference: true,
    },
  },
  refundFailed: {
    label: 'Mark not sent',
    title: (subject) => `Couldn’t send ${subject}?`,
    body: 'The organiser sees the refund as failed, with your reason, and can try again or return the money another way.',
    confirm: 'Mark as not sent',
    done: () => 'Marked as not sent',
    isDestructive: true,
    reason: { label: 'Why', rule: markRefundFailedSchema.shape.reason },
  },
  payoutApprove: {
    label: 'Approve',
    title: (subject) => `Approve ${subject}?`,
    body: 'It goes in the next bank file. Nothing is sent until that file is made.',
    confirm: 'Approve',
    done: () => 'Approved. It goes in the next bank file',
    isDestructive: false,
  },
  payoutPaid: {
    label: 'Mark paid',
    title: (subject) => `Did ${subject} arrive?`,
    body: 'Enter the reference the bank gave the transfer. The owner and finance are emailed, and Mela’s door fees it netted off are marked settled.',
    confirm: 'It’s paid',
    done: () => 'Marked paid',
    isDestructive: false,
    reason: {
      label: 'The bank’s reference',
      rule: markPayoutPaidSchema.shape.reference,
      isReference: true,
    },
  },
  payoutFailed: {
    label: 'Mark not paid',
    title: (subject) => `The bank refused ${subject}?`,
    body: 'The money goes back to what is available to them, and the owner is emailed your reason, so they can fix their account details.',
    confirm: 'Mark as not paid',
    done: () => 'Marked as not paid. The money is back in their balance',
    isDestructive: true,
    reason: { label: 'Why', rule: markPayoutFailedSchema.shape.reason },
  },
  payoutCancel: {
    label: 'Cancel payout',
    title: (subject) => `Cancel ${subject}?`,
    body: 'Before it is sent. The money goes back to what is available to them, and the owner is emailed your reason.',
    confirm: 'Cancel the payout',
    done: () => 'Cancelled. The money is back in their balance',
    isDestructive: true,
    reason: { label: 'Why', rule: reasonRule },
  },
};

/** An action named in a link, or null for one that isn't. */
export const actionOf = (value: string | undefined): ConsoleAction | null =>
  CONSOLE_ACTIONS.find((action) => action === value) ?? null;
