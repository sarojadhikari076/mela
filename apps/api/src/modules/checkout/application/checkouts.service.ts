import { randomUUID } from 'node:crypto';

import { Injectable, Logger } from '@nestjs/common';
import { SUPPORTED_CURRENCIES } from '@ticketpulse/contracts';
import type {
  CheckoutDetails,
  CheckoutPayment,
  CheckoutView,
  EventView,
  CreateCheckoutInput,
  CreatedCheckout,
} from '@ticketpulse/contracts';
import { ClsService } from 'nestjs-cls';
import { z } from 'zod';

import { EnvService } from '../../../core/config/env.service.js';
import { DomainError } from '../../../core/errors/domain-error.js';
import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import { Clock } from '../../../core/time/clock.js';
import {
  BasketService,
  resolveOrderAnswers,
  TicketsUnavailableError,
  type BasketGroup,
} from '../../catalog/index.js';
import { EventsService } from '../../events/index.js';
import { HOLD_DURATION_MS, HoldsService, PAYMENT_EXTENSION_MS } from '../../inventory/index.js';
import { OrdersRepository, signOrder } from '../../orders/index.js';
import { OrganizationsService } from '../../organizations/index.js';
import { PaymentAccountsRepository, PaymentGateway, payoutStatus } from '../../payments/index.js';
import { PromoCodeNotValidError, PromoRedemptionsService } from '../../promotions/index.js';
import {
  AgeNotConfirmedError,
  CheckoutClosedError,
  CheckoutNotFoundError,
  DetailsMissingError,
  PaymentInProgressError,
  PaymentsUnavailableError,
} from '../domain/checkout-errors.js';
import { priceOf } from '../domain/checkout-price.js';
import { parseItemAnswers, parseOrderAnswers } from '../domain/checkout-answers.js';
import { parseAttendees, resolveAttendees } from '../domain/checkout-attendees.js';
import { signCheckout, verifyCheckout } from '../domain/checkout-token.js';
import { CheckoutCompletion } from './checkout-completion.service.js';
import {
  CheckoutsRepository,
  NO_PROMO,
  type CheckoutRecord,
} from '../infrastructure/checkouts.repository.js';

const NOT_CHARGED = "You haven't been charged. Try again shortly.";

@Injectable()
export class CheckoutsService {
  private readonly logger = new Logger(CheckoutsService.name);

  constructor(
    private readonly checkouts: CheckoutsRepository,
    private readonly events: EventsService,
    private readonly baskets: BasketService,
    private readonly holds: HoldsService,
    private readonly organizations: OrganizationsService,
    private readonly orders: OrdersRepository,
    private readonly accounts: PaymentAccountsRepository,
    private readonly gateway: PaymentGateway,
    private readonly completion: CheckoutCompletion,
    private readonly promos: PromoRedemptionsService,
    private readonly tenant: TenantContext,
    private readonly cls: ClsService,
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  private get secret(): string {
    return this.env.get('BETTER_AUTH_SECRET');
  }

  private view(
    record: CheckoutRecord,
    event: EventView,
    order: { id: string; code: string } | null,
    questions: BasketGroup[],
  ): CheckoutView {
    const { id, firstName, lastName, email, phone, ageConfirmed, minimumAge } = record;
    const { addressLine1, addressLine2, city, postcode, country } = record;
    const currency = z.enum(SUPPORTED_CURRENCIES).parse(record.currency);
    const price = priceOf(record);
    const money = (amountMinor: number) => ({ amountMinor, currency });
    const hasLapsed = record.status === 'OPEN' && record.expiresAt <= this.clock.now();
    const answers = parseOrderAnswers(record.orderAnswers);

    return {
      id,
      status: hasLapsed ? 'EXPIRED' : record.status,
      eventSlug: event.slug,
      eventName: event.name,
      event: {
        startsAt: event.startsAt,
        timezone: event.timezone,
        venueName: event.venueName,
        city: event.city,
        coverImageUrl: event.coverImageUrl,
      },
      expiresAt: record.expiresAt.toISOString(),
      firstName,
      lastName,
      email,
      phone,
      addressLine1,
      addressLine2,
      city,
      postcode,
      country,
      ageConfirmed,
      minimumAge,
      lines: record.items.map((item, index) => {
        return {
          id: item.id,
          ticketTypeId: item.ticketTypeId,
          name: item.name,
          choices: item.choiceNames,
          answers: parseItemAnswers(item.answers).map(({ question, answer }) => ({
            question,
            answer,
          })),
          itemType: item.itemType,
          attendees: parseAttendees(item.attendees),
          quantity: item.quantity,
          unitPrice: money(item.unitPriceMinor),
          total: money(price.lines[index]?.subtotalMinor ?? 0),
        };
      }),
      questions: questions.map((group) => {
        const given = answers.find(({ optionGroupId }) => optionGroupId === group.id);

        return {
          id: group.id,
          name: group.name,
          description: group.description,
          type: group.type,
          isRequired: group.isRequired,
          isSensitive: group.isSensitive,
          choices: group.choices.map(({ id: choiceId, name }) => ({ id: choiceId, name })),
          choiceIds: given?.choiceIds ?? [],
          text: given?.text ?? '',
        };
      }),
      promoCode: record.promoCode,
      discount: money(price.discountMinor),
      bookingFee: money(price.buyerFeeMinor),
      total: money(price.totalMinor),
      orderCode: order?.code ?? null,
      orderToken: order ? signOrder(order.id, this.env.get('TICKET_SIGNING_SECRET')) : null,
    };
  }

  private questionsFor({ eventId, items }: CheckoutRecord): Promise<BasketGroup[]> {
    return this.baskets.orderQuestions(
      eventId,
      items.map(({ ticketTypeId }) => ticketTypeId),
    );
  }

  private async viewInTenant(record: CheckoutRecord): Promise<CheckoutView> {
    const [event, order, questions] = await Promise.all([
      this.events.find(record.eventId),
      this.orders.findByCheckout(record.id),
      this.questionsFor(record),
    ]);

    return this.view(record, event, order, questions);
  }

  /** Nothing here runs until the token matches, so an id alone reaches nothing. */
  private async open<Result>(
    id: string,
    token: string | undefined,
    work: (record: CheckoutRecord) => Promise<Result>,
  ): Promise<Result> {
    const record = z.uuid().safeParse(id).success ? await this.checkouts.find(id) : null;

    if (!record || !token || !verifyCheckout(id, token, this.secret)) {
      throw new CheckoutNotFoundError();
    }

    return this.cls.run(() => {
      this.tenant.enter(record.organizationId);

      return work(record);
    });
  }

  async create({ eventSlug, clientKey, lines }: CreateCheckoutInput): Promise<CreatedCheckout> {
    const { id: eventId, organizationId } = await this.events.findPublicBySlug(eventSlug);

    return this.cls.run(async () => {
      this.tenant.enter(organizationId);

      const repeat = await this.checkouts.findByClientKey(eventId, clientKey);

      if (repeat) {
        return this.created(repeat);
      }

      const event = await this.events.find(eventId);

      if (event.status !== 'PUBLISHED') {
        throw new TicketsUnavailableError();
      }

      const basket = await this.baskets.resolve(eventId, lines);

      // Refused before any hold, so a buyer never fills in details for a sale that can't finish.
      if (basket.lines.some(({ unitPriceMinor }) => unitPriceMinor > 0)) {
        await this.chargeableAccount(organizationId);
      }

      const { vatRateBp } = await this.organizations.vatSettings();
      const id = randomUUID();
      const isNew = await this.checkouts.create({
        id,
        organizationId,
        eventId,
        clientKey,
        minimumAge: basket.minimumAge,
        currency: basket.currency,
        feeMode: event.feeMode,
        vatRateBp,
        expiresAt: new Date(this.clock.now().getTime() + HOLD_DURATION_MS),
        items: basket.lines,
      });

      if (isNew) {
        try {
          await this.holds.place({ eventId, checkoutId: id, items: basket.holdItems });
        } catch (error) {
          await this.checkouts.remove(organizationId, id);
          throw this.withoutStock(error);
        }
      }

      const record = await this.checkouts.findByClientKey(eventId, clientKey);

      if (!record) {
        throw new TicketsUnavailableError();
      }

      return this.created(record);
    });
  }

  /** The inventory error carries how many are left, which buyers don't see (decision 120). */
  private withoutStock(error: unknown): unknown {
    return error instanceof DomainError && error.code === 'INSUFFICIENT_CAPACITY'
      ? new TicketsUnavailableError()
      : error;
  }

  private async created(record: CheckoutRecord): Promise<CreatedCheckout> {
    return {
      ...(await this.viewInTenant(record)),
      token: signCheckout(record.id, this.secret),
    };
  }

  find(id: string, token: string | undefined): Promise<CheckoutView> {
    return this.open(id, token, (record) => this.viewInTenant(record));
  }

  saveDetails(
    id: string,
    token: string | undefined,
    details: CheckoutDetails,
  ): Promise<CheckoutView> {
    return this.open(id, token, async (record) => {
      if (record.minimumAge !== null && !details.ageConfirmed) {
        throw new AgeNotConfirmedError(
          `This order needs everyone to be ${String(record.minimumAge)} or over.`,
        );
      }

      const { organizationId } = record;
      const { answers, attendees, ...contact } = details;
      const orderAnswers = resolveOrderAnswers(await this.questionsFor(record), answers);
      const byItem = resolveAttendees(record.items, attendees);

      if (
        !(await this.checkouts.saveDetails(
          organizationId,
          id,
          contact,
          orderAnswers,
          byItem,
          this.clock.now(),
        ))
      ) {
        throw new CheckoutClosedError();
      }

      await this.confirmPromoLimit(record, contact.email);

      return this.viewInTenant({
        ...record,
        ...contact,
        orderAnswers,
        items: record.items.map((item) => ({ ...item, attendees: byItem.get(item.id) ?? [] })),
      });
    });
  }

  /**
   * A code can arrive before the email, so its per-customer limit is checked here. Their details
   * stay saved, and without the code they can carry on.
   */
  private async confirmPromoLimit(record: CheckoutRecord, email: string): Promise<void> {
    const { id, eventId, promoCodeId } = record;

    if (promoCodeId && !(await this.promos.rebind(eventId, promoCodeId, id, email))) {
      await this.dropPromo(record);
      throw new PromoCodeNotValidError();
    }
  }

  /** Stripe's amount and ours must never differ, or a buyer could pay and get no order. */
  private async cancelPayment({ id, organizationId, paymentIntentId }: CheckoutRecord) {
    const account = await this.accounts.findByOrganization(organizationId);

    if (paymentIntentId && account) {
      if (!(await this.gateway.cancelPayment(account.stripeAccountId, paymentIntentId))) {
        throw new PaymentInProgressError();
      }

      await this.checkouts.clearPayment(organizationId, id);
    }
  }

  private async dropPromo(record: CheckoutRecord): Promise<void> {
    await this.cancelPayment(record);
    await this.promos.release(record.id);
    await this.checkouts.savePromo(record.organizationId, record.id, NO_PROMO);
  }

  private assertOpen({ status, expiresAt }: CheckoutRecord): void {
    if (status !== 'OPEN' || expiresAt <= this.clock.now()) {
      throw new CheckoutClosedError();
    }
  }

  /** Doc 07: a discount needs something to come off, so free items don't count. */
  applyPromoCode(id: string, token: string | undefined, code: string): Promise<CheckoutView> {
    return this.open(id, token, async (record) => {
      this.assertOpen(record);

      const { eventId, currency, email, organizationId, items } = record;
      const lookup = {
        eventId,
        code,
        currency,
        ticketTypeIds: items
          .filter(({ unitPriceMinor }) => unitPriceMinor > 0)
          .map(({ ticketTypeId }) => ticketTypeId),
      };

      // Checked first, so a mistyped code doesn't cost the buyer the payment they've started.
      await this.promos.check(lookup);
      await this.cancelPayment(record);

      const promo = await this.promos.apply({ ...lookup, checkoutId: id, email });
      const applied = {
        promoCodeId: promo.promoCodeId,
        promoCode: promo.code,
        discountType: promo.discountType,
        discountValue: promo.value,
        discountTicketTypeIds: promo.ticketTypeIds,
      };

      await this.checkouts.savePromo(organizationId, id, applied);

      return this.viewInTenant({ ...record, ...applied, paymentIntentId: null });
    });
  }

  removePromoCode(id: string, token: string | undefined): Promise<CheckoutView> {
    return this.open(id, token, async (record) => {
      this.assertOpen(record);
      await this.dropPromo(record);

      return this.viewInTenant({ ...record, ...NO_PROMO, paymentIntentId: null });
    });
  }

  /** Publishing checked this once, and Stripe can restrict an account after that (doc 16). */
  private async chargeableAccount(organizationId: string) {
    const account = await this.accounts.findByOrganization(organizationId);

    if (!account || payoutStatus(account) !== 'ACTIVE') {
      throw new PaymentsUnavailableError();
    }

    return account;
  }

  private publishableKey(): string {
    try {
      return this.gateway.publishableKey;
    } catch {
      throw new PaymentsUnavailableError(NOT_CHARGED);
    }
  }

  async startPayment(id: string, token: string | undefined): Promise<CheckoutPayment> {
    return this.open(id, token, async (record) => {
      const { organizationId } = record;
      const now = this.clock.now();

      this.assertOpen(record);

      if (!record.email) {
        throw new DetailsMissingError();
      }

      const price = priceOf(record);

      if (price.totalMinor === 0) {
        await this.completion.complete(record, null);

        return {
          orderCode: (await this.orders.findByCheckout(id))?.code ?? null,
          publishableKey: null,
          stripeAccountId: null,
          clientSecret: null,
        };
      }

      const account = await this.chargeableAccount(organizationId);

      // Asked first, so a server with no key refuses before anything changes.
      const publishableKey = this.publishableKey();
      const expiresAt = new Date(record.expiresAt.getTime() + PAYMENT_EXTENSION_MS);

      if (await this.checkouts.startPayment(organizationId, id, now, expiresAt)) {
        await this.holds.extend(id, expiresAt);
      }

      const { name } = await this.events.find(record.eventId);
      const { id: paymentIntentId, clientSecret } = await this.gateway
        .createPayment({
          checkoutId: id,
          accountId: account.stripeAccountId,
          amountMinor: price.totalMinor,
          platformFeeMinor: price.platformFeeMinor,
          currency: record.currency,
          description: name,
          attempt: record.paymentAttempt,
        })
        .catch((error: unknown) => {
          this.logger.error({ error, checkoutId: id }, 'Stripe refused a payment');
          throw new PaymentsUnavailableError(NOT_CHARGED);
        });

      await this.checkouts.savePaymentIntent(organizationId, id, paymentIntentId);

      return {
        orderCode: null,
        publishableKey,
        stripeAccountId: account.stripeAccountId,
        clientSecret,
      };
    });
  }

  /**
   * For the confirmation page, which can arrive before the webhook. Asks Stripe, so a browser
   * still decides nothing, and a missed webhook can't leave a paid buyer with no tickets.
   */
  confirmPayment(id: string, token: string | undefined): Promise<CheckoutView> {
    return this.open(id, token, async ({ paymentIntentId, organizationId }) => {
      const account = await this.accounts.findByOrganization(organizationId);

      if (paymentIntentId && account) {
        await this.completion.fromPayment({
          paymentIntentId,
          stripeAccountId: account.stripeAccountId,
        });
      }

      const record = await this.checkouts.find(id);

      if (!record) {
        throw new CheckoutNotFoundError();
      }

      return this.viewInTenant(record);
    });
  }

  /** Repeating this is harmless, because only an open checkout has holds to give back. */
  async cancel(id: string, token: string | undefined): Promise<void> {
    await this.open(id, token, async ({ organizationId }) => {
      if (await this.checkouts.cancel(organizationId, id)) {
        await this.holds.release(id);
        await this.promos.release(id);
      }
    });
  }
}
