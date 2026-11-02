import { orderEventSchema, type OrderEvent } from '@ticketpulse/contracts';

type OrderEventRow = {
  id: string;
  type: string;
  actorName: string;
  data: unknown;
  occurredAt: Date;
};

export function toOrderEvent({ occurredAt, ...event }: OrderEventRow): OrderEvent {
  return orderEventSchema.parse({ ...event, occurredAt: occurredAt.toISOString() });
}
