import type { BrandColorId } from '@mela/contracts';

import type { EmailSite } from './components/layout.js';
import { renderEmail, type RenderedEmail } from './render.js';
import { AttendeeEmail, type AttendeeEmailProps } from './templates/attendee-email.js';
import {
  EventReminderEmail,
  type EventReminderEmailProps,
} from './templates/event-reminder-email.js';
import { NoticeEmail } from './templates/notice-email.js';
import { OrderEmail, type OrderEmailProps } from './templates/order-email.js';
import { OrderNoticeEmail, type OrderNoticeEmailProps } from './templates/order-notice-email.js';

/** Emails to buyers and the people they bought for. */

export function renderOrderEmail(props: OrderEmailProps): Promise<RenderedEmail> {
  return renderEmail(
    props.isGuest
      ? `You’re on the guest list for ${props.eventName}`
      : `Your tickets for ${props.eventName}`,
    <OrderEmail {...props} />,
  );
}

export function renderAttendeeEmail(props: AttendeeEmailProps): Promise<RenderedEmail> {
  const count = props.tickets.length + props.ticketsLeftOut;

  return renderEmail(
    `${props.buyerName} sent you ${count === 1 ? 'a ticket' : `${String(count)} tickets`} for ${props.eventName}`,
    <AttendeeEmail {...props} />,
  );
}

export function renderOrderNoticeEmail(props: OrderNoticeEmailProps): Promise<RenderedEmail> {
  return renderEmail(props.subject, <OrderNoticeEmail {...props} />);
}

export function renderEventReminderEmail(props: EventReminderEmailProps): Promise<RenderedEmail> {
  return renderEmail(
    `${props.eventName} is ${props.startsIn}: your tickets`,
    <EventReminderEmail {...props} />,
  );
}

type RenderTicketLookupEmailArgs = {
  site: EmailSite;
  code: string;
  minutes: number;
};

export function renderTicketLookupEmail({
  site,
  code,
  minutes,
}: RenderTicketLookupEmailArgs): Promise<RenderedEmail> {
  return renderEmail(
    `${code} is your Mela code`,
    <NoticeEmail
      audience="buyer"
      code={{ value: code, caption: `Works once, for ${String(minutes)} minutes` }}
      eyebrow="Find my tickets"
      footer="If you didn't ask for this, you can ignore it. Nobody can see your tickets without this code."
      heading="Here’s your code"
      paragraphs={['Enter it on the page you came from to see every order made with this address.']}
      preview={`Your code is ${code}. It works once, for ${String(minutes)} minutes.`}
      site={site}
    />,
  );
}

type RenderBuyerDataEmailArgs = {
  site: EmailSite;
  code: string;
  minutes: number;
};

/** The code that opens someone's own copy of what is held about them, under doc 09. */
export function renderBuyerDataEmail({
  site,
  code,
  minutes,
}: RenderBuyerDataEmailArgs): Promise<RenderedEmail> {
  return renderEmail(
    `${code} is your Mela code`,
    <NoticeEmail
      audience="buyer"
      code={{ value: code, caption: `Works once, for ${String(minutes)} minutes` }}
      eyebrow="Your data"
      footer="If you didn't ask for this, you can ignore it. Nobody can see your data without this code."
      heading="Here’s your code"
      paragraphs={[
        'Enter it on the page you came from to download everything we hold about you: your orders, the answers you gave and anything you reported.',
      ]}
      preview={`Your code is ${code}. It works once, for ${String(minutes)} minutes.`}
      site={site}
    />,
  );
}

type RenderErasureCodeEmailArgs = {
  site: EmailSite;
  code: string;
  minutes: number;
};

/**
 * The code that erases someone's record, under doc 09. A different code from the one that
 * downloads a copy, and the email says plainly what spending it does, because it cannot be undone.
 */
export function renderErasureCodeEmail({
  site,
  code,
  minutes,
}: RenderErasureCodeEmailArgs): Promise<RenderedEmail> {
  return renderEmail(
    `${code} is your Mela code`,
    <NoticeEmail
      audience="buyer"
      code={{ value: code, caption: `Works once, for ${String(minutes)} minutes` }}
      eyebrow="Delete my data"
      footer="If you didn't ask for this, ignore it and nothing happens. Nobody can delete your data without this code."
      heading="Here’s your code"
      paragraphs={[
        'Entering it deletes your name, address, phone number and the answers you gave when you bought. This cannot be undone.',
        'Your orders stay, without you attached to them: we have to keep what we were paid and when, and your tickets will no longer have a name on them.',
        'If you only wanted a copy of your data, close this and ask for that instead.',
      ]}
      preview={`Your code is ${code}. It works once, for ${String(minutes)} minutes.`}
      site={site}
    />,
  );
}

type RenderLatePaymentRefundEmailArgs = {
  site: EmailSite;
  firstName: string;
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
  firstName,
  eventName,
  organiserName,
  amount,
  eventUrl,
  reason,
  byHandThrough,
}: RenderLatePaymentRefundEmailArgs): Promise<RenderedEmail> {
  const isSoldOut = reason === 'SOLD_OUT';
  const refunded = byHandThrough === undefined ? 'we’ve refunded' : 'we’re refunding';

  return renderOrderNoticeEmail({
    site,
    subject: `${byHandThrough === undefined ? 'We’ve refunded' : 'We’re refunding'} your ${amount} for ${eventName}`,
    eyebrow: 'Refund',
    heading: isSoldOut
      ? `Those tickets had gone, so ${refunded} you`
      : `We couldn’t issue your tickets, so ${refunded} you`,
    paragraphs: [
      isSoldOut
        ? `Hi ${firstName}, your payment went through after your time to pay had ended, and by then someone else had bought the last of those tickets.`
        : `Hi ${firstName}, your payment went through, but we couldn’t issue tickets for it.`,
      byHandThrough === undefined
        ? `We’ve refunded the full ${amount}. It goes back the way you paid, and usually arrives within 5 to 10 working days.`
        : `We’re sending the full ${amount} back to the ${byHandThrough} account you paid from. It usually arrives within 5 working days.`,
    ],
    highlight: {
      label: byHandThrough === undefined ? 'Refunded' : 'Being refunded',
      value: amount,
    },
    note: 'You don’t have tickets for this order. If other tickets are still on sale, you can buy them again.',
    eventName,
    organiserName,
    orderCode: null,
    url: eventUrl,
    urlLabel: 'See what’s still on sale',
  });
}

type RenderTicketHolderRefundEmailArgs = {
  site: EmailSite;
  holderName: string;
  buyerName: string;
  eventName: string;
  organiserName: string;
  brand?: BrandColorId;
  ticketCount: number;
};

/** For someone the buyer named, whose own ticket was refunded. */
export function renderTicketHolderRefundEmail({
  site,
  holderName,
  buyerName,
  eventName,
  organiserName,
  brand,
  ticketCount,
}: RenderTicketHolderRefundEmailArgs): Promise<RenderedEmail> {
  const tickets = ticketCount === 1 ? 'Your ticket' : `${String(ticketCount)} of your tickets`;

  return renderOrderNoticeEmail({
    site,
    subject: `${tickets} for ${eventName} no longer ${ticketCount === 1 ? 'works' : 'work'}`,
    eyebrow: 'Ticket cancelled',
    heading: `${tickets} ${ticketCount === 1 ? 'was' : 'were'} cancelled`,
    paragraphs: [
      `Hi ${holderName}, ${buyerName}, who booked ${eventName}, had ${ticketCount === 1 ? 'the ticket' : 'these tickets'} we sent you refunded. ${ticketCount === 1 ? 'Its QR code' : 'Their QR codes'} won’t let anyone in.`,
    ],
    note: `Any money goes back to ${buyerName}, so ask them if you weren’t expecting this.`,
    eventName,
    organiserName,
    brand,
    orderCode: null,
    url: null,
  });
}
