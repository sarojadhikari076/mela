/**
 * The words of the emails about money Mela pays an organiser, in English, the source: its identity
 * check (decision 464) and each payout to its bank (decision 466). They go to the owner and
 * finance, in each one's language. `money-ne.ts` holds the same keys, values and tags, which
 * `messages.spec.ts` checks.
 */
export const moneyEn = {
  payoutUpdated: {
    eyebrow: 'Payout',
    open: 'Open Payouts',
    footer: 'Sent to the owner and finance at {organisation} whenever a payout moves on.',
    preview: 'Your payout of {amount} for {organisation}: {state}.',
    detailLabel: 'Reference or reason',
    amountLabel: 'Amount',
    states: {
      REQUESTED: 'asked for',
      APPROVED: 'approved',
      SENT: 'sent to your bank',
      PAID: 'paid',
      FAILED: 'not paid',
      CANCELLED: 'cancelled',
    },
    subject: 'Your payout of {amount} is {state}',
    heading: 'Your payout is {state}',
    body: {
      REQUESTED: 'Hi {name}, Mela has your request for {amount} and will check it.',
      APPROVED:
        'Hi {name}, Mela has approved {amount} for {organisation} and will send it in its next bank transfer.',
      SENT: 'Hi {name}, Mela has sent {amount} to your bank account. Banks in Nepal usually take one working day.',
      PAID: 'Hi {name}, {amount} has reached your bank account. The bank’s reference is below.',
      FAILED:
        'Hi {name}, your bank didn’t accept the transfer of {amount}, so it is back in what Mela holds for you. Check your account details in Settings.',
      CANCELLED:
        'Hi {name}, Mela cancelled the payout of {amount}, and it is back in what Mela holds for you.',
    },
  },
  payoutCheck: {
    eyebrow: 'Identity check',
    open: 'Open the check',
    footer: 'Sent to the owner and finance at {organisation} when Mela reviews its identity check.',
    preview: 'Your identity check for {organisation}: {state}.',
    states: {
      APPROVE: 'approved',
      REQUEST_CHANGES: 'changes needed',
      REJECT: 'refused',
    },
    APPROVE: {
      subject: 'Mela has approved {organisation} for payouts',
      heading: 'You can be paid out',
      body: 'Hi {name}, Mela has checked who {organisation} is and the bank account it gave. Rupees Mela collects for you can now be paid out to that account.',
      calloutBody: 'Changing these details later pauses payouts until Mela checks them again.',
    },
    REQUEST_CHANGES: {
      subject: 'Mela needs a change to {organisation}’s identity check',
      heading: 'One more thing before Mela can pay you',
      body: 'Hi {name}, Mela looked at the identity check for {organisation} and needs something changed before it can approve it.',
      calloutTitle: 'What Mela asked for',
      action: 'Change and send again',
    },
    REJECT: {
      subject: 'Mela could not approve {organisation} for payouts',
      heading: 'Your identity check was refused',
      body: 'Hi {name}, Mela could not approve the identity check for {organisation}, so it can’t pay out to the account given. Reply to this email if you think this is wrong.',
      calloutTitle: 'Why',
    },
  },
  invoice: {
    TAX_INVOICE: 'Tax invoice',
    INVOICE: 'Invoice',
    number: 'Invoice {number}, fiscal year {fiscalYear}',
    seller: 'Seller',
    pan: 'PAN {pan}',
    buyer: 'Buyer',
    order: 'Order {code}, {event}',
    date: 'Date',
    item: 'Item',
    quantity: 'Qty',
    price: 'Price',
    amount: 'Amount',
    discount: 'Discount',
    tickets: 'Tickets',
    taxable: 'Taxable amount',
    vat: 'VAT at {rate}%',
    noVat: 'No VAT is charged: the seller is registered for PAN only.',
    fees: 'Mela’s booking and message fees',
    feesNote: 'Paid to Mela alongside the tickets, and not part of this sale.',
    total: 'Total paid',
    footer: 'Issued by {seller} through Mela. Keep it for your records.',
  },
} as const;
