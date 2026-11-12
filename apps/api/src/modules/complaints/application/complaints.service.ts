import {
  COMPLAINT_DAYS,
  DEFAULT_LANGUAGE,
  type ComplaintReceipt,
  type CreateComplaint,
} from '@mela/contracts';
import { Injectable, Logger } from '@nestjs/common';

import { isUniqueViolation } from '#core/database/prisma-errors.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';
import { Clock } from '#core/time/clock.js';

import { OrdersRepository } from '../../orders/index.js';
import { newComplaintReference } from '../domain/complaint-reference.js';
import { COMPLAINT_RECEIVED_TOPIC } from '../domain/complaint-topics.js';
import { ComplaintsRepository } from '../infrastructure/complaints.repository.js';

const DAY_MS = 86_400_000;
const REFERENCE_ATTEMPTS = 5;

/**
 * A buyer's complaint to Mela (decision 501): saved with a reference and a date 15 days on, and
 * acknowledged by email in their language, in the same transaction through the outbox.
 */
@Injectable()
export class ComplaintsService {
  private readonly logger = new Logger(ComplaintsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly complaints: ComplaintsRepository,
    private readonly orders: OrdersRepository,
    private readonly clock: Clock,
  ) {}

  async submit(input: CreateComplaint): Promise<ComplaintReceipt> {
    const createdAt = this.clock.now();
    const dueAt = new Date(createdAt.getTime() + COMPLAINT_DAYS * DAY_MS);

    // A filled trap field is a bot. It's told the same as a person, and nothing is saved.
    if (input.website !== '') {
      this.logger.warn('Dropped a complaint with the hidden field filled');

      return { reference: 'CMP-RECEIVED', dueAt: dueAt.toISOString() };
    }

    // The code ties it to the organiser behind the order, when there is one; a wrong one is kept
    // as typed, because the buyer may have misread it and staff can still find the order.
    const order = input.orderCode === '' ? null : await this.orders.findByCode(input.orderCode);

    for (let attempt = 1; ; attempt += 1) {
      try {
        const reference = newComplaintReference();

        await this.prisma.$transaction(async (transaction) => {
          const id = await this.complaints.create(transaction, {
            reference,
            name: input.name,
            email: input.email,
            phone: input.phone,
            orderCode: input.orderCode === '' ? null : input.orderCode,
            organizationId: order?.organizationId ?? null,
            category: input.category,
            message: input.message,
            language: input.language ?? DEFAULT_LANGUAGE,
            createdAt,
            dueAt,
          });

          await writeOutboxEvent(transaction, COMPLAINT_RECEIVED_TOPIC, { complaintId: id });
        });

        return { reference, dueAt: dueAt.toISOString() };
      } catch (error) {
        if (!isUniqueViolation(error) || attempt === REFERENCE_ATTEMPTS) {
          throw error;
        }
      }
    }
  }
}
