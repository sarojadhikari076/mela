import type { Language, RefundPolicy } from '@mela/contracts';

import type { EmailSite } from './components/layout.js';
import { InLanguage, translatorFor } from './i18n.js';
import { renderEmail, type RenderedEmail } from './render.js';
import { AttendeeEmail, type AttendeeEmailProps } from './templates/attendee-email.js';
import {
  EventReminderEmail,
  startsInWords,
  type EventReminderEmailProps,
} from './templates/event-reminder-email.js';
import { NoticeEmail } from './templates/notice-email.js';
import { OrderEmail, type OrderEmailProps } from './templates/order-email.js';

/**
 * Emails to buyers and the people they bought for, each in the language the buyer bought in
 * (decision 440). The two about someone's own data stay English, as the page they come from is.
 */

type InLanguageArgs = { language: Language };

export function renderOrderEmail({
  language,
  ...props
}: OrderEmailProps & InLanguageArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);

  return renderEmail(
    t(props.isGuest ? 'order.guestSubject' : 'order.subject', { event: props.eventName }),
    <InLanguage language={language}>
      <OrderEmail {...props} />
    </InLanguage>,
  );
}

export function renderAttendeeEmail({
  language,
  ...props
}: AttendeeEmailProps & InLanguageArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);

  return renderEmail(
    t('attendee.subject', {
      buyer: props.buyerName,
      event: props.eventName,
      count: props.tickets.length + props.ticketsLeftOut,
    }),
    <InLanguage language={language}>
      <AttendeeEmail {...props} />
    </InLanguage>,
  );
}

export function renderEventReminderEmail({
  language,
  ...props
}: EventReminderEmailProps & InLanguageArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);

  return renderEmail(
    t('reminder.subject', { event: props.eventName, startsIn: startsInWords(t, props.startsIn) }),
    <InLanguage language={language}>
      <EventReminderEmail {...props} />
    </InLanguage>,
  );
}

type RenderTicketLookupEmailArgs = {
  site: EmailSite;
  /** The page's the code was asked from, which is where it is entered. */
  language: Language;
  code: string;
  minutes: number;
};

export function renderTicketLookupEmail({
  site,
  language,
  code,
  minutes,
}: RenderTicketLookupEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);

  return renderEmail(
    t('lookup.subject', { code }),
    <InLanguage language={language}>
      <NoticeEmail
        audience="buyer"
        code={{ value: code, caption: t('lookup.caption', { minutes }) }}
        eyebrow={t('lookup.eyebrow')}
        footer={t('lookup.footer')}
        heading={t('lookup.heading')}
        paragraphs={[t('lookup.body')]}
        preview={t('lookup.preview', { code, minutes })}
        site={site}
      />
    </InLanguage>,
  );
}

type RefundPolicyFacts = { refundPolicy: RefundPolicy | null; refundPolicyDetails: string };

/**
 * An event's refund policy as a buyer reads it, for an email, a ticket PDF or a tickets page: a
 * standard one in their language, and an organiser's own in the words they wrote.
 */
export function refundPolicyIn(
  language: Language,
  { refundPolicy, refundPolicyDetails }: RefundPolicyFacts,
): string {
  if (refundPolicy === 'CUSTOM') {
    return refundPolicyDetails;
  }

  return translatorFor(language)(`refundPolicy.${refundPolicy ?? 'ASK'}`);
}

/**
 * What a calendar entry says about the tickets. Never the order's own link: its fragment is the
 * credential, and a calendar entry is sent to Google in a query string, synced and shared.
 */
export function calendarNoteIn(language: Language, orderCode: string): string {
  return translatorFor(language)('calendar.order', { code: orderCode });
}

/** A named attendee's calendar entry, which has no order to name. */
export function attendeeCalendarNoteIn(language: Language, eventName: string): string {
  return translatorFor(language)('calendar.attendee', { event: eventName });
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
