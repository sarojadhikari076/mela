import { Injectable } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';

import { publicKeyFor, signTicket } from '../domain/ticket-credential.js';
import { ticketKeySet, type TicketKeySet } from '../domain/ticket-keys.js';

type CredentialArgs = { eventId: string; ticketId: string; keyId: string };

/**
 * The ticket signing keys, read once at boot (decision 1060): new tickets take the current key's
 * id, and every credential is signed, and every manifest's public keys worked out, under the key
 * the ticket names.
 */
@Injectable()
export class TicketKeys {
  private readonly keys: TicketKeySet;

  constructor(env: EnvService) {
    this.keys = ticketKeySet({
      list: env.get('TICKET_SIGNING_KEYS'),
      currentId: env.get('TICKET_SIGNING_KEY_ID'),
      fallback: env.get('TICKET_SIGNING_SECRET'),
    });
  }

  get currentKeyId(): string {
    return this.keys.currentId;
  }

  /** The ticket's QR credential. A ticket under a retired key must be reissued first. */
  credential({ eventId, ticketId, keyId }: CredentialArgs): string {
    const secret = this.keys.secrets.get(keyId);

    if (secret === undefined) {
      throw new Error(`Ticket ${ticketId} is under key ${keyId}, which is retired`);
    }

    return signTicket(secret, { eventId, ticketId, keyId });
  }

  /** The event's public key for `keyId`, or null for a key that is retired or never was. */
  publicKey(eventId: string, keyId: string): string | null {
    const secret = this.keys.secrets.get(keyId);

    return secret === undefined ? null : publicKeyFor(secret, eventId, keyId);
  }
}
