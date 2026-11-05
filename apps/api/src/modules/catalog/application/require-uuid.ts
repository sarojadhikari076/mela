import { isUuid } from '@ticketpulse/contracts';

/** Ids come from the address, so one that can't exist is not found, before any query runs. */
export function requireUuid(id: string, notFound: () => Error): void {
  if (!isUuid(id)) {
    throw notFound();
  }
}
