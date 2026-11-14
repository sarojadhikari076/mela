import { randomUUID } from 'node:crypto';

import {
  DEFAULT_LANGUAGE,
  MAX_ACTIVE_CHECKOUTS_PER_ADDRESS,
  MAX_ACTIVE_CHECKOUTS_PER_DEVICE,
  type CheckoutDetails,
  type CheckoutView,
  type CreateCheckoutInput,
  type CreatedCheckout,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import { EnvService } from '#core/config/env.service.js';
import { DomainError } from '#core/errors/domain-error.js';
import { SmsSender } from '#core/sms/sms-sender.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import {
  BasketService,
  resolveOrderAnswers,
  TicketsUnavailableError,
} from '../../catalog/index.js';
import { EventsService } from '../../events/index.js';
import { HOLD_DURATION_MS, HoldsService } from '../../inventory/index.js';
import { OrganizationsService } from '../../organizations/index.js';
import { toStoredPayment } from '../../payments/index.js';
import { OrganizationPolicies } from '../../platform-settings/index.js';
import { PromoCodeNotValidError, PromoRedemptionsService } from '../../promotions/index.js';
import { resolveAttendees } from '../domain/checkout-attendees.js';
import { contactOf } from '../domain/checkout-contact.js';
import {
  AgeNotConfirmedError,
  CheckoutClosedError,
  PaymentInProgressError,
  TooManyCheckoutsError,
} from '../domain/checkout-errors.js';
import { repricedBy } from '../domain/checkout-price.js';
import { BotCheckService } from '../infrastructure/bot-check.service.js';
import {
  CheckoutsRepository,
  NO_PROMO,
  type CheckoutClient,
  type CheckoutRecord,
} from '../infrastructure/checkouts.repository.js';

import { CheckoutAccess } from './checkout-access.js';
import { CheckoutPayments } from './checkout-payments.service.js';
import { CheckoutViews } from './checkout-views.js';
import { PaymentWithdrawal } from './payment-withdrawal.js';
import { smsOfferFor } from './sms-offer.js';

@Injectable()
export class CheckoutsService {
  constructor(
    private readonly access: CheckoutAccess,
    private readonly views: CheckoutViews,
    private readonly payments: CheckoutPayments,
    private readonly checkouts: CheckoutsRepository,
    private readonly events: EventsService,
    private readonly baskets: BasketService,
    private readonly cls: ClsService,
    private readonly holds: HoldsService,
    private readonly organizations: OrganizationsService,
    private readonly policies: OrganizationPolicies,
    private readonly withdrawal: PaymentWithdrawal,
    private readonly promos: PromoRedemptionsService,
    private readonly botCheck: BotCheckService,
    private readonly tenant: TenantContext,
    private readonly env: EnvService,
    private readonly sms: SmsSender,
    private readonly clock: Clock,
  ) {}

  async create(
    { eventSlug, clientKey, deviceKey, lines, botCheckToken, language }: CreateCheckoutInput,
    clientAddress: string,
  ): Promise<CreatedCheckout> {
    const { id: eventId, organizationId } = await this.events.findPublicBySlug(eventSlug);

    return this.cls.run(async () => {
      this.tenant.enter(organizationId);

      const repeat = await this.checkouts.findByClientKey(eventId, clientKey);

      if (repeat) {
        return this.created(repeat);
      }

      // After the repeat check, so a double click on a slow connection is not asked to prove it
      // is human twice with a token that can only be spent once.
      await this.botCheck.assertHuman(botCheckToken, clientAddress);
      await this.assertNotHoarding({ deviceKey, clientAddress });

      const event = await this.events.find(eventId);

      if (event.status !== 'PUBLISHED') {
        throw new TicketsUnavailableError();
      }

      const basket = await this.baskets.resolve(event, lines);

      // Refused before any hold, so a buyer never fills in details for a sale that can't finish.
      if (basket.lines.some(({ unitPriceMinor }) => unitPriceMinor > 0)) {
        await this.payments.assertChargeable(organizationId, event.currency);
      }

      // The fee and SMS prices are fixed now, so staff changing them never reaches a buyer who is
      // already in checkout (decision 495).
      const [{ vatRateBp }, { fee, sms }] = await Promise.all([
        this.organizations.vatSettings(),
        this.policies.chargeTermsFor(organizationId, basket.currency),
      ]);
      const id = randomUUID();
      const isNew = await this.checkouts.create({
        id,
        organizationId,
        eventId,
        clientKey,
        deviceKey,
        clientAddress,
        minimumAge: basket.minimumAge,
        currency: basket.currency,
        feeMode: event.feeMode,
        vatRateBp,
        feePercentBp: fee.percentBp,
        feeFixedMinor: fee.fixedMinor,
        feeCapMinor: fee.capMinor,
        smsFeeHomeMinor: sms?.home ?? null,
        smsFeeAbroadMinor: sms?.abroad ?? null,
        language: language ?? DEFAULT_LANGUAGE,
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

      return this.created(record, { event, questions: basket.questions });
    });
  }

  /**
   * Doc 07: capacity must not be hoardable by one buyer, device or address. A repeat of the same
   * `clientKey` never reaches here, so this only counts genuinely new checkouts.
   *
   * A script can mint a new device key per request, which is why the address limit is here too,
   * and why the bot check is the other half of this (decision 331).
   */
  private async assertNotHoarding(client: CheckoutClient): Promise<void> {
    // Locally and in tests every request comes from one address, which is what `RATE_LIMITS=off`
    // exists for. The device limit stays on everywhere, because a test is its own device.
    const byAddress = this.env.get('RATE_LIMITS') === 'on';
    const { device, address } = await this.checkouts.countActive(
      { ...client, clientAddress: byAddress ? client.clientAddress : '' },
      this.clock.now(),
    );

    if (device >= MAX_ACTIVE_CHECKOUTS_PER_DEVICE || address >= MAX_ACTIVE_CHECKOUTS_PER_ADDRESS) {
      throw new TooManyCheckoutsError();
    }
  }

  /** The inventory error carries how many are left, which buyers don't see (decision 120). */
  private withoutStock(error: unknown): unknown {
    return error instanceof DomainError && error.code === 'INSUFFICIENT_CAPACITY'
      ? new TicketsUnavailableError()
      : error;
  }

  private async created(
    record: CheckoutRecord,
    known?: Parameters<CheckoutViews['of']>[1],
  ): Promise<CreatedCheckout> {
    return {
      ...(await this.views.of(record, known)),
      token: this.access.tokenFor(record.id),
    };
  }

  find(id: string, token: string | undefined): Promise<CheckoutView> {
    return this.access.open(id, token, (record) => this.views.of(record));
  }

  saveDetails(
    id: string,
    token: string | undefined,
    details: CheckoutDetails,
  ): Promise<CheckoutView> {
    return this.access.open(id, token, async (record) => {
      if (record.minimumAge !== null && !details.ageConfirmed) {
        throw new AgeNotConfirmedError(
          `This order needs everyone to be ${String(record.minimumAge)} or over.`,
        );
      }

      const { organizationId } = record;
      const { answers, attendees, phoneCountry, ...given } = details;
      const contact = {
        ...given,
        ...contactOf(
          { phone: given.phone, phoneCountry, phoneChannel: given.phoneChannel ?? null },
          smsOfferFor(record, this.sms),
        ),
      };
      // Who is texted, and whether anyone is, sets the message fee, so a payment made for the old
      // answer goes before the new one is saved. Any other edit leaves an open payment alone.
      const reprices = repricedBy(record, {
        phone: contact.phone,
        phoneChannel: contact.phoneChannel,
        // A different number loses its proof (decision 448), and the fee with it.
        phoneVerifiedAt: contact.phone === record.phone ? record.phoneVerifiedAt : null,
      });

      if (reprices) {
        await this.withdrawal.withdraw(record);
      }

      const questions = await this.views.questionsFor(record);
      const orderAnswers = resolveOrderAnswers(questions, answers);
      const byItem = resolveAttendees(record.items, attendees);

      if (
        !(await this.checkouts.saveDetails({
          organizationId,
          id,
          details: contact,
          orderAnswers,
          attendees: byItem,
          reprices,
          now: this.clock.now(),
        }))
      ) {
        throw await this.lostChange(id);
      }

      // A buyer with no email is the same customer by their number, for a code's own limit.
      await this.confirmPromoLimit(record, contact.email || contact.phone);

      return this.views.of(
        {
          ...record,
          ...contact,
          phoneVerifiedAt: contact.phone === record.phone ? record.phoneVerifiedAt : null,
          orderAnswers,
          items: record.items.map((item) => ({ ...item, attendees: byItem.get(item.id) ?? [] })),
        },
        { questions },
      );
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

  /** Saved before the use is given back, so losing to a payment in another tab changes nothing. */
  private async dropPromo(record: CheckoutRecord): Promise<void> {
    await this.withdrawal.withdraw(record);

    if (!(await this.checkouts.savePromo(record.organizationId, record.id, NO_PROMO))) {
      throw await this.lostChange(record.id);
    }

    await this.promos.release(record.id);
  }

  /**
   * Why a change to the price found the checkout moved on since it was read: closed, or a payment
   * started in another tab, whose price has to stand.
   */
  private async lostChange(id: string): Promise<DomainError> {
    const current = await this.checkouts.find(id);

    return current?.status === 'OPEN' ? new PaymentInProgressError() : new CheckoutClosedError();
  }

  /** Doc 07: a discount needs something to come off, so free items don't count. */
  applyPromoCode(id: string, token: string | undefined, code: string): Promise<CheckoutView> {
    return this.access.open(id, token, async (record) => {
      this.access.assertOpen(record);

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
      await this.withdrawal.withdraw(record);

      const promo = await this.promos.apply({ ...lookup, checkoutId: id, email });
      const applied = {
        promoCodeId: promo.promoCodeId,
        promoCode: promo.code,
        discountType: promo.discountType,
        discountValue: promo.value,
        discountTicketTypeIds: promo.ticketTypeIds,
      };

      if (!(await this.checkouts.savePromo(organizationId, id, applied))) {
        await this.promos.release(id);
        throw await this.lostChange(id);
      }

      return this.views.of({ ...record, ...applied, ...toStoredPayment(null) });
    });
  }

  removePromoCode(id: string, token: string | undefined): Promise<CheckoutView> {
    return this.access.open(id, token, async (record) => {
      this.access.assertOpen(record);
      await this.dropPromo(record);

      return this.views.of({ ...record, ...NO_PROMO, ...toStoredPayment(null) });
    });
  }

  /**
   * Repeating this is harmless, because only an open checkout has holds to give back. A payment
   * still open is taken back first: left open, it could finish the order after the places and the
   * code's use had gone back, and a single-use code could be spent again and again. Once money is
   * moving it can't be taken back, and the checkout stays as it is (`PaymentInProgressError`).
   */
  async cancel(id: string, token: string | undefined): Promise<void> {
    await this.access.open(id, token, async (record) => {
      if (record.status !== 'OPEN') {
        return;
      }

      await this.withdrawal.withdraw(record);

      if (await this.checkouts.cancel(record.organizationId, id)) {
        await this.holds.release(id);
        await this.promos.release(id);
      }
    });
  }
}
