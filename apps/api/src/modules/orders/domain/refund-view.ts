import { refundSchema, type Refund } from '@ticketpulse/contracts';

type RefundRow = {
  id: string;
  status: string;
  kind: string;
  reason: string;
  amountMinor: number;
  currency: string;
  includeFees: boolean;
  actorName: string;
  failureReason: string | null;
  createdAt: Date;
};

export function toRefundView({ amountMinor, currency, createdAt, ...refund }: RefundRow): Refund {
  return refundSchema.parse({
    ...refund,
    amount: { amountMinor, currency },
    createdAt: createdAt.toISOString(),
  });
}
