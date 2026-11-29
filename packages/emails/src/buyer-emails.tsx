import type { Language, RefundPolicy } from '@mela/contracts';

import type { EmailSite } from './components/layout.js';
import { InLanguage, translatorFor } from './i18n.js';
import { renderEmail, renderEmailIn, type RenderedEmail } from './render.js';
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

type RenderSignInCodeEmailArgs = RenderTicketLookupEmailArgs & {
  /** The page that signs in with this code at a press, its address and code after the `#`. */
  link?: string | null;
};

/**
 * The code that signs anyone in to Mela, or makes their account (decision 1034, ADR 0015), with a
 * button that signs in at a press when it was asked for on the web. Like Find my tickets' code, it
 * names nothing about the person, as anyone may have typed the address.
 */
export function renderSignInCodeEmail({
  site,
  language,
  code,
  minutes,
  link = null,
}: RenderSignInCodeEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);

  return renderEmail(
    t('signIn.subject', { code }),
    <InLanguage language={language}>
      <NoticeEmail
        audience="buyer"
        action={link === null ? undefined : { url: link, label: t('signIn.action') }}
        code={{ value: code, caption: t('signIn.caption', { minutes }) }}
        eyebrow={t('signIn.eyebrow')}
        footer={t('signIn.footer')}
        heading={t('signIn.heading')}
        paragraphs={[t('signIn.body')]}
        preview={t('signIn.preview', { code, minutes })}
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

type RenderBuyerDataEmailArgs = InLanguageArgs & {
  site: EmailSite;
  code: string;
  minutes: number;
};

/** What each kind of data code says, under `myData`: a copy, or deleting the buyer's details. */
const DATA_CODE_WORDS = {
  access: { eyebrow: 'accessEyebrow', footer: 'accessFooter', body: ['accessBody'] },
  erasure: {
    eyebrow: 'erasureEyebrow',
    footer: 'erasureFooter',
    body: ['erasureBody', 'erasureOrders', 'erasureCopy'],
  },
  deletion: {
    eyebrow: 'deletionEyebrow',
    footer: 'deletionFooter',
    body: ['deletionBody', 'erasureOrders'],
  },
} as const;

function renderDataCodeEmail(
  kind: keyof typeof DATA_CODE_WORDS,
  { site, language, code, minutes }: RenderBuyerDataEmailArgs,
): Promise<RenderedEmail> {
  const t = translatorFor(language);
  const words = DATA_CODE_WORDS[kind];

  return renderEmailIn(
    language,
    t('myData.subject', { code }),
    <NoticeEmail
      audience="buyer"
      code={{ value: code, caption: t('myData.caption', { minutes }) }}
      eyebrow={t(`myData.${words.eyebrow}`)}
      footer={t(`myData.${words.footer}`)}
      heading={t('myData.heading')}
      paragraphs={words.body.map((key) => t(`myData.${key}`))}
      preview={t('myData.preview', { code, minutes })}
      site={site}
    />,
  );
}

/** The code that opens everything Mela holds about a buyer, in the language they asked in. */
export function renderBuyerDataEmail(args: RenderBuyerDataEmailArgs): Promise<RenderedEmail> {
  return renderDataCodeEmail('access', args);
}

/** The code that deletes a buyer's details, saying what goes and what has to stay. */
export function renderErasureCodeEmail(args: RenderBuyerDataEmailArgs): Promise<RenderedEmail> {
  return renderDataCodeEmail('erasure', args);
}

/** The code that closes a buyer account and erases what it reaches (decision 1048). */
export function renderAccountDeletionCodeEmail(
  args: RenderBuyerDataEmailArgs,
): Promise<RenderedEmail> {
  return renderDataCodeEmail('deletion', args);
}
