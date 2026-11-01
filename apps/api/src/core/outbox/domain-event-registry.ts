import { Injectable } from '@nestjs/common';

type Handler = (payload: unknown) => Promise<void>;

/** Delivery is at least once, so a handler must cope with seeing an event twice. */
@Injectable()
export class DomainEventRegistry {
  private readonly handlers = new Map<string, Handler[]>();

  /** A topic can have many consumers, such as `hold.expired` in checkout and promotions. */
  on(topic: string, handler: Handler): void {
    this.handlers.set(topic, [...this.handlersFor(topic), handler]);
  }

  handlersFor(topic: string): readonly Handler[] {
    return this.handlers.get(topic) ?? [];
  }
}
