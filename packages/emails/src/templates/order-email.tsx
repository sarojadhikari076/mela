import { storefrontPath } from '@mela/contracts';
import { Text } from 'react-email';

import { Actions, Button, TextLink } from '../components/actions.js';
import {
  Block,
  Callout,
  Details,
  Divider,
  Heading,
  Paragraph,
  SectionTitle,
} from '../components/blocks.js';
import {
  EventFactList,
  EventHero,
  Receipt,
  TicketStub,
  type EmailTicket,
  type EventFacts,
  type ReceiptLine,
} from '../components/event.js';
import { EmailLayout, type EmailSite } from '../components/layout.js';
import { CLASS, text } from '../components/theme.js';
import { useLanguage, useWords } from '../i18n.js';

export type OrderEmailTicket = EmailTicket;
export type OrderEmailLine = ReceiptLine;

export type OrderEmailProps = EventFacts & {
  site: EmailSite;
  firstName: string;
  organiserName: string;
  orderCode: string;
  paidOn: string;
  lines: OrderEmailLine[];
  /** Null when there was none to pay. */
  bookingFee: string | null;
  /** Null when the seller doesn't charge VAT. */
  vat: string | null;
  total: string;
  tickets: OrderEmailTicket[];
  /** Tickets too many to show here, which the button still leads to. */
  ticketsLeftOut: number;
  url: string;
  refundPolicy: string;
  minimumAge: number | null;
  /** On the guest list, so there's no receipt and nothing to refund. */
  isGuest?: boolean;
};

export type TicketListProps = {
  tickets: readonly EmailTicket[];
  ticketsLeftOut: number;
  /** Where the tickets left out are: on the tickets page too, or only in the PDF. */
  leftOutIn: 'page' | 'pdf';
  url?: string;
};

/** The tickets, then what to know before going. Shared by every email that carries tickets. */
export function TicketList({ tickets, ticketsLeftOut, leftOutIn, url }: TicketListProps) {
  const t = useWords();
  const count = tickets.length + ticketsLeftOut;

  return (
    <>
      <SectionTitle detail={t('tickets.detail')}>{t('tickets.title', { count })}</SectionTitle>
      {tickets.map((ticket, index) => (
        <TicketStub key={ticket.code} count={count} position={index + 1} ticket={ticket} />
      ))}
      {ticketsLeftOut > 0 && (
        <Text className={CLASS.muted} style={{ ...text.small, marginTop: '14px' }}>
          {leftOutIn === 'page' && url
            ? t.rich('tickets.leftOutOnPage', {
                count: ticketsLeftOut,
                link: (chunks) => <TextLink href={url}>{chunks}</TextLink>,
              })
            : t('tickets.leftOutInPdf', { count: ticketsLeftOut })}
        </Text>
      )}
    </>
  );
}

export type GoodToKnowProps = {
  minimumAge: number | null;
  refundPolicy: React.ReactNode | null;
};

export function GoodToKnow({ minimumAge, refundPolicy }: GoodToKnowProps) {
  const t = useWords();

  return (
    <Details
      rows={[
        ...(minimumAge === null
          ? []
          : [{ label: t('tickets.ageLimit'), value: t('tickets.ageValue', { age: minimumAge }) }]),
        ...(refundPolicy === null ? [] : [{ label: t('tickets.refunds'), value: refundPolicy }]),
        { label: t('tickets.atTheDoor'), value: t('tickets.atTheDoorValue') },
      ]}
    />
  );
}

/**
 * Ordered by what a buyer needs at each moment: that it worked, when and where to go, the tickets
 * themselves, then the receipt. The organiser is named as the seller, because they are one.
 */
export function OrderEmail({
  site,
  brand,
  firstName,
  eventName,
  organiserName,
  imageUrl,
  when,
  venueName,
  venueAddress,
  directionsUrl,
  calendarUrl,
  orderCode,
  paidOn,
  lines,
  bookingFee,
  vat,
  total,
  tickets,
  ticketsLeftOut,
  url,
  refundPolicy,
  minimumAge,
  isGuest = false,
}: OrderEmailProps) {
  const t = useWords();
  const language = useLanguage();
  const hasTickets = tickets.length + ticketsLeftOut > 0;
  const words = { event: eventName, organiser: organiserName, name: firstName, code: orderCode };

  return (
    <EmailLayout
      audience="buyer"
      brand={brand}
      footer={t(isGuest ? 'order.guestFooter' : 'order.footer', words)}
      hero={
        <EventHero
          eventName={eventName}
          eyebrow={t(isGuest ? 'order.guestEyebrow' : 'order.eyebrow')}
          imageUrl={imageUrl}
          venueName={venueName}
          when={when}
        />
      }
      label={isGuest ? t('order.guestLabel') : orderCode}
      preview={t(isGuest ? 'order.guestPreview' : 'order.preview', words)}
      site={site}
    >
      <Block isFirst>
        <Heading as="h2">{t(isGuest ? 'order.guestHeading' : 'order.heading', words)}</Heading>
        <Paragraph>{t(isGuest ? 'order.guestBody' : 'order.body', words)}</Paragraph>
        <Actions>
          <Button href={url}>{t('order.viewTickets')}</Button>
        </Actions>
        <EventFactList
          calendarUrl={calendarUrl}
          directionsUrl={directionsUrl}
          venueAddress={venueAddress}
          venueName={venueName}
          when={when}
        />
      </Block>

      {hasTickets && (
        <Block>
          <Divider />
          <TicketList
            leftOutIn="page"
            tickets={tickets}
            ticketsLeftOut={ticketsLeftOut}
            url={url}
          />
        </Block>
      )}

      {!isGuest && (
        <Block>
          <Divider />
          <SectionTitle
            detail={t('order.receiptDetail', { date: paidOn, organiser: organiserName })}
          >
            {t('order.receiptTitle', { code: orderCode })}
          </SectionTitle>
          <Receipt bookingFee={bookingFee} lines={lines} total={total} vat={vat} />
        </Block>
      )}

      <Block isLast>
        <Divider />
        <SectionTitle>{t('tickets.goodToKnow')}</SectionTitle>
        <GoodToKnow minimumAge={minimumAge} refundPolicy={isGuest ? null : refundPolicy} />
        <Callout title={t('order.changeTitle')}>
          {t.rich('order.changeBody', {
            organiser: organiserName,
            link: (chunks) => (
              <TextLink href={`${site.webUrl}${storefrontPath(language, '/find-tickets')}`}>
                {chunks}
              </TextLink>
            ),
          })}
        </Callout>
      </Block>
    </EmailLayout>
  );
}
