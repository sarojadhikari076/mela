import {
  markPayoutFailedSchema,
  markPayoutPaidSchema,
  markRefundFailedSchema,
  markRefundSentSchema,
  recordDoorFeePaymentSchema,
} from '@mela/contracts';

import { reasonRule, type ActionCopy } from './action-copy';

/** Refunds sent by hand, bank payouts and door fees (decisions 1029, 1030). */
export const MONEY_ACTIONS = {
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
} as const satisfies Record<
  | 'refundSent'
  | 'refundFailed'
  | 'payoutApprove'
  | 'payoutPaid'
  | 'payoutFailed'
  | 'payoutCancel'
  | 'doorFeePaid',
  ActionCopy
>;
