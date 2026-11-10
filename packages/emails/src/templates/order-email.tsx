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
  leftOutNote: React.ReactNode;
};

/** The tickets, then what to know before going. Shared by every email that carries tickets. */
export function TicketList({ tickets, ticketsLeftOut, leftOutNote }: TicketListProps) {
  const count = tickets.length + ticketsLeftOut;

  return (
    <>
      <SectionTitle detail="Show one QR code per person at the door, on your phone or printed. Screenshots work too.">
        {count === 1 ? 'Your ticket' : `Your ${String(count)} tickets`}
      </SectionTitle>
      {tickets.map((ticket, index) => (
        <TicketStub key={ticket.code} count={count} position={index + 1} ticket={ticket} />
      ))}
      {ticketsLeftOut > 0 && (
        <Text className={CLASS.muted} style={{ ...text.small, marginTop: '14px' }}>
          {ticketsLeftOut} more {ticketsLeftOut === 1 ? 'ticket is' : 'tickets are'} {leftOutNote}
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
  return (
    <Details
      rows={[
        ...(minimumAge === null
          ? []
          : [
              {
                label: 'Age limit',
                value: `${String(minimumAge)} and over. ID may be checked at the door.`,
              },
            ]),
        ...(refundPolicy === null ? [] : [{ label: 'Refunds', value: refundPolicy }]),
        {
          label: 'At the door',
          value: 'Each code lets one person in, once. Keep this email to yourself.',
        },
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
  const hasTickets = tickets.length + ticketsLeftOut > 0;

  return (
    <EmailLayout
      audience="buyer"
      brand={brand}
      footer={`${isGuest ? 'Given' : 'Sold'} by ${organiserName}. Mela issues these tickets on their behalf. Please keep this email private: anyone with its link or QR codes can use your tickets.`}
      hero={
        <EventHero
          eventName={eventName}
          eyebrow={isGuest ? 'You’re on the guest list' : 'Order confirmed'}
          imageUrl={imageUrl}
          venueName={venueName}
          when={when}
        />
      }
      label={isGuest ? 'Guest list' : orderCode}
      preview={
        isGuest
          ? `${organiserName} has put you on the guest list for ${eventName}.`
          : `You're going to ${eventName}. Order ${orderCode}, with your tickets inside.`
      }
      site={site}
    >
      <Block isFirst>
        <Heading>
          {isGuest ? `You’re on the guest list, ${firstName}!` : `You’re going, ${firstName}!`}
        </Heading>
        <Paragraph>
          {isGuest
            ? `${organiserName} has put you on the guest list for ${eventName}. Your tickets are below, and in the attached PDF.`
            : `Your order for ${eventName} is confirmed. Your tickets are below, and in the attached PDF.`}
        </Paragraph>
        <Actions>
          <Button href={url}>View your tickets</Button>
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
            leftOutNote={
              <>
                on <TextLink href={url}>your tickets page</TextLink> and in the PDF.
              </>
            }
            tickets={tickets}
            ticketsLeftOut={ticketsLeftOut}
          />
        </Block>
      )}

      {!isGuest && (
        <Block>
          <Divider />
          <SectionTitle detail={`Paid ${paidOn}, to ${organiserName}`}>
            Order {orderCode}
          </SectionTitle>
          <Receipt bookingFee={bookingFee} lines={lines} total={total} vat={vat} />
        </Block>
      )}

      <Block isLast>
        <Divider />
        <SectionTitle>Good to know</SectionTitle>
        <GoodToKnow minimumAge={minimumAge} refundPolicy={isGuest ? null : refundPolicy} />
        <Callout title="Need to change something?">
          {organiserName} runs this event, so ask them about refunds or changes. Lost this email?
          Use <TextLink href={`${site.webUrl}/find-tickets`}>Find my tickets</TextLink> with this
          address.
        </Callout>
      </Block>
    </EmailLayout>
  );
}
