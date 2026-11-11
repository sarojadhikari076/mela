import {
  PAYMENT_PROVIDER_NAMES,
  type BrandColorId,
  type Language,
  type PaymentProviderId,
} from '@mela/contracts';

import type { EmailSite } from './components/layout.js';
import { InLanguage, translatorFor, type EmailTranslator } from './i18n.js';
import { renderEmail, type RenderedEmail } from './render.js';
import { OrderNoticeEmail, type OrderNoticeEmailProps } from './templates/order-notice-email.js';

/** Something that changed on a booking, told to the buyer in their language (decision 440). */

export function renderOrderNoticeEmail({
  language,
  ...props
}: OrderNoticeEmailProps & { language: Language }): Promise<RenderedEmail> {
  return renderEmail(
    props.subject,
    <InLanguage language={language}>
      <OrderNoticeEmail {...props} />
    </InLanguage>,
  );
}

/** What every notice about one order says about it, from the API. */
export type OrderNoticeFacts = {
  site: EmailSite;
  language: Language;
  eventName: string;
  organiserName: string;
  brand?: BrandColorId;
  orderCode: string;
  /** Null when no ticket on the order still works. */
  url: string | null;
};

type RenderRefundNoticeEmailArgs = OrderNoticeFacts & {
  amount: string;
  isEventCancelled: boolean;
  /**
   * What the order was paid through. A wallet's refund goes back to the wallet, and only a card's
   * takes the 5 to 10 working days a bank does. Null for a free order, which has nothing to refund.
   */
  provider: PaymentProviderId | null;
  /** How many tickets this refund stopped working, and whether that was all of them. */
  voided: number;
  isWhole: boolean;
};

/** An organiser's refund, or one for a cancelled event. */
export function renderRefundNoticeEmail({
  amount,
  isEventCancelled,
  provider,
  voided,
  isWhole,
  ...facts
}: RenderRefundNoticeEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(facts.language);
  const isWallet = provider !== null && provider !== 'STRIPE';

  return renderOrderNoticeEmail({
    ...facts,
    subject: t('refund.subject', { amount }),
    eyebrow: t(isEventCancelled ? 'notice.eventCancelled' : 'refund.eyebrow'),
    heading: t('refund.heading', { amount }),
    highlight: { label: t('refund.refunded'), value: amount },
    paragraphs: [
      ...(isEventCancelled ? [t('notice.cancelledNote')] : []),
      isWallet
        ? t('refund.toWallet', { wallet: PAYMENT_PROVIDER_NAMES[provider] })
        : t('refund.toCard'),
      ...(voided > 0
        ? [isWhole ? t('notice.allVoided') : t('refund.someVoided', { count: voided })]
        : []),
    ],
  });
}

type RenderOrderCancelledEmailArgs = OrderNoticeFacts & { isEventCancelled: boolean };

/** An order cancelled with nothing to refund, such as a free one. */
export function renderOrderCancelledEmail({
  isEventCancelled,
  ...facts
}: RenderOrderCancelledEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(facts.language);

  return renderOrderNoticeEmail({
    ...facts,
    subject: t('cancelled.subject', { code: facts.orderCode }),
    eyebrow: t(isEventCancelled ? 'notice.eventCancelled' : 'cancelled.eyebrow'),
    heading: t('cancelled.heading'),
    paragraphs: [...(isEventCancelled ? [t('notice.cancelledNote')] : []), t('notice.allVoided')],
  });
}

/** "Hi Ada", or "Hi there" when no name was given, in either language. */
function greetingFor(t: EmailTranslator, name: string | null): string {
  return name === null ? t('greeting.anyone') : t('greeting.hello', { name });
}

type RenderLatePaymentRefundEmailArgs = {
  site: EmailSite;
  language: Language;
  /** Null when the checkout never got one. */
  firstName: string | null;
  eventName: string;
  organiserName: string;
  amount: string;
  eventUrl: string;
  /** `SOLD_OUT`: paid after the hold ran out, and the last places had gone. Otherwise unsaid. */
  reason: 'SOLD_OUT' | 'NOT_ISSUED';
  /**
   * Set when the money couldn't go back through the provider, so Mela sends it back by hand
   * (decision 437): the provider's name, such as eSewa. The email then says it is on its way.
   */
  byHandThrough?: string;
};

/** A payment that went through for a checkout that could not become an order. */
export function renderLatePaymentRefundEmail({
  site,
  language,
  firstName,
  eventName,
  organiserName,
  amount,
  eventUrl,
  reason,
  byHandThrough,
}: RenderLatePaymentRefundEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);
  const isByHand = byHandThrough !== undefined;
  const words = {
    greeting: greetingFor(t, firstName),
    event: eventName,
    amount,
    wallet: byHandThrough ?? '',
  };
  const heading = {
    SOLD_OUT: t(isByHand ? 'latePayment.soldOutByHand' : 'latePayment.soldOutRefunded'),
    NOT_ISSUED: t(isByHand ? 'latePayment.notIssuedByHand' : 'latePayment.notIssuedRefunded'),
  }[reason];

  return renderOrderNoticeEmail({
    site,
    language,
    subject: t(isByHand ? 'latePayment.subjectByHand' : 'latePayment.subjectRefunded', words),
    eyebrow: t('latePayment.eyebrow'),
    heading,
    paragraphs: [
      t(reason === 'SOLD_OUT' ? 'latePayment.soldOutBody' : 'latePayment.notIssuedBody', words),
      t(isByHand ? 'latePayment.byHandBody' : 'latePayment.refundedBody', words),
    ],
    highlight: {
      label: t(isByHand ? 'latePayment.byHandLabel' : 'latePayment.refundedLabel'),
      value: amount,
    },
    note: t('latePayment.note'),
    eventName,
    organiserName,
    orderCode: null,
    url: eventUrl,
    urlLabel: t('latePayment.stillOnSale'),
  });
}

type RenderTicketHolderRefundEmailArgs = {
  site: EmailSite;
  /** The order's, as the buyer chose it for the people they bought for. */
  language: Language;
  /** Null when the buyer gave no name for them. */
  holderName: string | null;
  buyerName: string;
  eventName: string;
  organiserName: string;
  brand?: BrandColorId;
  ticketCount: number;
};

/** For someone the buyer named, whose own ticket was refunded. */
export function renderTicketHolderRefundEmail({
  site,
  language,
  holderName,
  buyerName,
  eventName,
  organiserName,
  brand,
  ticketCount,
}: RenderTicketHolderRefundEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);
  const words = {
    event: eventName,
    buyer: buyerName,
    count: ticketCount,
    greeting: greetingFor(t, holderName),
  };

  return renderOrderNoticeEmail({
    site,
    language,
    subject: t('holderRefund.subject', words),
    eyebrow: t('holderRefund.eyebrow'),
    heading: t('holderRefund.heading', words),
    paragraphs: [t('holderRefund.body', words)],
    note: t('holderRefund.note', words),
    eventName,
    organiserName,
    brand,
    orderCode: null,
    url: null,
  });
}
