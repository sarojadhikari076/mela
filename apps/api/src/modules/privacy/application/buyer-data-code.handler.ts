import { BUYER_DATA_PURPOSES, LANGUAGES, type BuyerDataPurpose } from '@mela/contracts';
import { renderBuyerDataEmail, renderErasureCodeEmail } from '@mela/emails';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';

import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';

import { LookupCodeIssuer, type LookupPurpose } from '../../ticketing/index.js';
import { BUYER_DATA_REQUESTED_TOPIC } from '../domain/privacy-topics.js';
import { BuyerDataRepository } from '../infrastructure/buyer-data.repository.js';

/** Defaulted, so an event queued before erasure existed still asks for the code it meant. */
const purpose = z.enum(BUYER_DATA_PURPOSES).default('access');
/** Defaulted too, for a request queued before the storefront spoke Nepali. */
const language = z.enum(LANGUAGES).default('en');

/** An address, or a number as E.164 since decision 455. */
const payloadSchema = z.union([
  z.object({ email: z.email(), purpose, language }),
  z.object({ phone: z.string().startsWith('+'), purpose, language }),
]);

/**
 * What each purpose needs: the row the code lives in, and the email that carries it, whose tag
 * its delivery is logged under. `access` keeps the `privacy` lookup purpose it was built with.
 */
const CODES: Record<
  BuyerDataPurpose,
  { lookup: LookupPurpose; tag: string; render: typeof renderBuyerDataEmail }
> = {
  access: { lookup: 'privacy', tag: 'my-data-code', render: renderBuyerDataEmail },
  erasure: { lookup: 'erasure', tag: 'erasure-code', render: renderErasureCodeEmail },
};

/**
 * Sends the code for either half of doc 09, to whichever contact asked. One handler for both,
 * because the limits and the "we tell you nothing either way" answer have to be the same whether
 * someone wants a copy or wants to be forgotten.
 */
@Injectable()
export class BuyerDataCodeHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly issuer: LookupCodeIssuer,
    private readonly buyer: BuyerDataRepository,
  ) {}

  onModuleInit(): void {
    this.registry.on(BUYER_DATA_REQUESTED_TOPIC, (payload) => this.handle(payload));
  }

  async handle(payload: unknown): Promise<void> {
    const { purpose: asked, language: chosen, ...contact } = payloadSchema.parse(payload);
    const { lookup, tag, render } = CODES[asked];

    await this.issuer.issue({
      contact,
      purpose: lookup,
      language: chosen,
      isKnown: () => this.buyer.isKnown(contact),
      email: { tag, render },
    });
  }
}
