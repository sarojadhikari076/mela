import { Injectable } from '@nestjs/common';

type Handler = (payload: unknown) => Promise<void>;

/** Delivery is at least once, so a handler must cope with seeing an event twice. */
@Injectable()
export class DomainEventRegistry {
  private readonly handlers = new Map<string, Handler>();

  on(topic: string, handler: Handler): void {
    this.handlers.set(topic, handler);
  }

  find(topic: string): Handler | undefined {
    return this.handlers.get(topic);
  }
}
