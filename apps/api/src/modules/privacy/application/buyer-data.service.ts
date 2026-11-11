import {
  DEFAULT_LANGUAGE,
  type BuyerDataExport,
  type RequestBuyerData,
  type VerifyBuyerData,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';
import { Clock } from '#core/time/clock.js';

import { LookupCodeVerifier } from '../../ticketing/index.js';
import { BUYER_DATA_REQUESTED_TOPIC } from '../domain/privacy-topics.js';
import { BuyerDataRepository } from '../infrastructure/buyer-data.repository.js';

/** Each attendee's answers, as they were given. Defensive, because the column is free-form JSON. */
function attendeesOf(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter(
    (entry): entry is Record<string, unknown> => typeof entry === 'object' && entry !== null,
  );
}

/**
 * The UK GDPR right of access, self-service (doc 09). A buyer has no account, so the address is
 * proved with an emailed code, exactly as finding their tickets is.
 */
@Injectable()
export class BuyerDataService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly codes: LookupCodeVerifier,
    private readonly buyer: BuyerDataRepository,
    private readonly clock: Clock,
  ) {}

  /**
   * Answers the same for every address and for either purpose, so nobody can test who has bought
   * what. Which code gets emailed, and whether anything is emailed at all, is the handler's.
   */
  async request({ email, purpose, language = DEFAULT_LANGUAGE }: RequestBuyerData): Promise<void> {
    await this.prisma.$transaction((transaction) =>
      writeOutboxEvent(transaction, BUYER_DATA_REQUESTED_TOPIC, { email, purpose, language }),
    );
  }

  async exportFor({ email, code }: VerifyBuyerData): Promise<BuyerDataExport> {
    await this.codes.spend(email, code, 'privacy');

    const [orders, reports, account] = await Promise.all([
      this.buyer.ordersFor(email),
      this.buyer.reportsFor(email),
      this.buyer.accountFor(email),
    ]);

    return {
      email,
      requestedAt: this.clock.now().toISOString(),
      account: account && { name: account.name, createdAt: account.createdAt.toISOString() },
      orders: orders.map((order) => ({
        code: order.code,
        status: order.status,
        placedAt: order.paidAt.toISOString(),
        eventName: order.event.name,
        organizationName: order.event.organization.name,
        currency: order.currency,
        totalMinor: order.totalMinor,
        firstName: order.firstName,
        lastName: order.lastName,
        email: order.email,
        phone: order.phone,
        items: order.items.map((item) => ({
          name: item.nameSnapshot,
          quantity: item.quantity,
          unitPriceMinor: item.unitPriceMinor,
          attendees: attendeesOf(item.attendees),
        })),
        answers: order.answers,
        tickets: order.tickets,
      })),
      reports: reports.map((report) => ({
        reference: report.reference,
        kind: report.kind,
        status: report.status,
        createdAt: report.createdAt.toISOString(),
        eventName: report.event.name,
        reporterName: report.reporterName,
        reporterEmail: report.reporterEmail,
        reporterPhone: report.reporterPhone,
        summary: report.summary,
        details: report.details,
        item: report.item,
        location: report.location,
        happenedWhen: report.happenedWhen,
        messages: report.messages.map((message) => ({
          authorName: message.authorName,
          body: message.body,
          createdAt: message.createdAt.toISOString(),
        })),
      })),
    };
  }
}
