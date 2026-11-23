import {
  type PlatformEvent,
  markPayoutFailedSchema,
  markPayoutPaidSchema,
  markRefundFailedSchema,
  markRefundSentSchema,
  platformReasonTextSchema,
  recordDoorFeePaymentSchema,
} from '@mela/contracts';
import { z as zod } from 'zod';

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
  'checkApprove',
  'checkChanges',
  'checkReject',
  'complaintResolve',
  'doorFeePaid',
  'orgSuspend',
  'orgReinstate',
  'feeOverrideEnd',
  'userSignOut',
  'userDisable',
  'userEnable',
  'userResetTwoStep',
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
    rule: zod.ZodType<string>;
    /** A bank's or a wallet's reference, typed as given, rather than a sentence. */
    isReference?: boolean;
  };
};

const reasonRule = platformReasonTextSchema;

/** What the organiser is told to change, which the API needs at least ten characters of. */
const noteRule = zod
  .string()
  .trim()
  .min(10, 'Say what the organiser needs to do, in at least 10 characters')
  .max(1000, 'Use 1000 characters or fewer');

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
  checkApprove: {
    label: 'Approve',
    title: () => 'Approve this check?',
    body: 'Mela can then pay this organiser out to the account named here. The owner is emailed.',
    confirm: 'Approve',
    done: (name) => `${name}’s check is approved`,
    isDestructive: false,
  },
  checkChanges: {
    label: 'Ask for changes',
    title: () => 'Ask for changes?',
    body: 'The owner is emailed what you write, and can fix it and send the check again.',
    confirm: 'Ask for changes',
    done: () => 'Changes asked for',
    isDestructive: false,
    reason: { label: 'What they need to do', rule: noteRule },
  },
  checkReject: {
    label: 'Refuse',
    title: () => 'Refuse this check?',
    body: 'A refused check is final: the owner can no longer change it, and nothing is paid out. Use Ask for changes for anything they can fix.',
    confirm: 'Refuse',
    done: () => 'Refused',
    isDestructive: true,
    reason: { label: 'Why', rule: noteRule },
  },
  complaintResolve: {
    label: 'Resolve',
    title: (reference) => `Resolve ${reference}?`,
    body: 'It leaves the open queue. The buyer isn’t emailed, so reply first if they should hear from us.',
    confirm: 'Resolve',
    done: (reference) => `${reference} is resolved`,
    isDestructive: false,
    reason: { label: 'How it was resolved', hint: 'For the log.', rule: reasonRule },
  },
  doorFeePaid: {
    label: 'Record payment',
    title: (subject) => `${subject}?`,
    body: 'Record it only once the money has reached Mela’s account. Every door fee the organiser still owes in that currency is settled.',
    confirm: 'Record payment',
    done: () => 'Payment recorded',
    isDestructive: false,
    reason: {
      label: 'The bank’s reference',
      rule: recordDoorFeePaymentSchema.shape.reference,
      isReference: true,
    },
  },
  orgSuspend: {
    label: 'Suspend',
    title: (name) => `Suspend ${name}?`,
    body: 'Its event pages and sales stop straight away. The team can still sign in, read, refund buyers and scan at the door. They see your reason.',
    confirm: 'Suspend',
    done: (name) => `${name} is suspended`,
    isDestructive: true,
    reason: {
      label: 'Why',
      hint: 'Such as “Chargebacks above 3% while we check their ID”. The organiser sees this.',
      rule: reasonRule,
    },
  },
  orgReinstate: {
    label: 'Reinstate',
    title: (name) => `Reinstate ${name}?`,
    body: 'It can sell again, and its team can make changes. Its events go back on their pages.',
    confirm: 'Reinstate',
    done: (name) => `${name} is reinstated`,
    isDestructive: false,
  },
  feeOverrideEnd: {
    label: 'End now',
    title: (subject) => `End ${subject}?`,
    body: 'New checkouts pay Mela’s usual fee from now on. Orders already paid keep theirs.',
    confirm: 'End it',
    done: () => 'Fee override ended',
    isDestructive: true,
    reason: { label: 'Why', rule: reasonRule },
  },
  userSignOut: {
    label: 'Sign out everywhere',
    title: (name) => `Sign ${name} out everywhere?`,
    body: 'Every browser and the door app sign out now. They can sign in again straight away.',
    confirm: 'Sign out everywhere',
    done: (name) => `${name} is signed out everywhere`,
    isDestructive: true,
  },
  userDisable: {
    label: 'Disable account',
    title: (name) => `Disable ${name}?`,
    body: 'They’re signed out everywhere, and can’t sign in again until an admin enables the account. Their organisations carry on.',
    confirm: 'Disable account',
    done: (name) => `${name} is disabled`,
    isDestructive: true,
    reason: { label: 'Why', rule: reasonRule },
  },
  userEnable: {
    label: 'Enable account',
    title: (name) => `Enable ${name}?`,
    body: 'They can sign in again.',
    confirm: 'Enable account',
    done: (name) => `${name} is enabled`,
    isDestructive: false,
  },
  userResetTwoStep: {
    label: 'Reset two-step',
    title: (name) => `Reset two-step verification for ${name}?`,
    body: 'Only once you’ve checked it’s really them. Their authenticator and backup codes stop working, they’re signed out, and they’re emailed that two-step is off.',
    confirm: 'Reset two-step',
    done: (name) => `Two-step verification is off for ${name}`,
    isDestructive: true,
    reason: {
      label: 'How did you check who they are?',
      hint: 'Such as “Video call, matched photo ID to the account owner”.',
      rule: reasonRule,
    },
  },
};

/** An action named in a link, or null for one that isn't. */
export const actionOf = (value: string | undefined): ConsoleAction | null =>
  CONSOLE_ACTIONS.find((action) => action === value) ?? null;

/** What an admin can do to one event's listing; support only opens its page (decision 1029). */
export function listingActions(event: PlatformEvent): ConsoleAction[] {
  return [
    ...(event.discovery === 'APPROVED' ? [] : (['list'] as const)),
    ...(event.discovery === 'REJECTED' ? [] : (['unlist'] as const)),
    event.takenDownAt === null ? 'takeDown' : 'restore',
  ];
}
