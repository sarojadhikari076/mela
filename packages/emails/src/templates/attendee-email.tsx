import { Hr, Img, Link, Section, Text } from 'react-email';
import type { CSSProperties } from 'react';

import { CARD_PADDING, COLORS, EmailLayout, text } from './email-layout.js';
import { Fact, TicketBlock, type OrderEmailTicket } from './order-email.js';

export type AttendeeEmailProps = {
  buyerName: string;
  eventName: string;
  organiserName: string;
  /** Null when the event has no artwork. */
  imageUrl: string | null;
  when: string;
  venueName: string;
  venueAddress: string;
  directionsUrl: string;
  calendarUrl: string;
  tickets: OrderEmailTicket[];
  /** Tickets too many to show here, which are all in the attached PDF. */
  ticketsLeftOut: number;
  refundPolicy: string;
  minimumAge: number | null;
};

const section: CSSProperties = { padding: `0 ${CARD_PADDING}` };
const rule: CSSProperties = { borderColor: COLORS.line, margin: '24px 0' };
const textLink: CSSProperties = { color: COLORS.ink, textDecoration: 'underline' };

/**
 * For someone the buyer named. It holds only that person's tickets, with no prices, no address and
 * no link to the order, which would open everyone else's tickets too.
 */
export function AttendeeEmail({
  buyerName,
  eventName,
  organiserName,
  imageUrl,
  when,
  venueName,
  venueAddress,
  directionsUrl,
  calendarUrl,
  tickets,
  ticketsLeftOut,
  refundPolicy,
  minimumAge,
}: AttendeeEmailProps) {
  const ticketCount = tickets.length + ticketsLeftOut;

  return (
    <EmailLayout
      footer={`Sold by ${organiserName}. TicketPulse issues these tickets on their behalf, and sent this because ${buyerName} gave us your address. Please keep this email private: anyone with its QR codes can use your tickets.`}
      preview={`${buyerName} sent you tickets for ${eventName}.`}
    >
      {imageUrl && (
        <Img
          alt=""
          src={imageUrl}
          style={{ display: 'block', height: 'auto', width: '100%' }}
          width="600"
        />
      )}

      <Section style={{ ...section, paddingTop: CARD_PADDING }}>
        <Text style={text.heading}>You&apos;re going to {eventName}</Text>
        <Text style={{ ...text.body, marginTop: '8px' }}>
          {buyerName} booked this and asked us to send it to you.
        </Text>
        <Hr style={rule} />
        <Fact label="When">
          {when}
          <br />
          <Link href={calendarUrl} style={{ ...textLink, fontSize: '14px' }}>
            Add to Google Calendar
          </Link>
        </Fact>
        <Fact label="Where">
          {venueName}
          <br />
          <span style={{ color: COLORS.muted, fontSize: '14px' }}>{venueAddress}</span>
          <br />
          <Link href={directionsUrl} style={{ ...textLink, fontSize: '14px' }}>
            Get directions
          </Link>
        </Fact>
      </Section>

      <Section style={section}>
        <Hr style={rule} />
        <Text style={{ ...text.body, fontWeight: 700 }}>
          {ticketCount === 1 ? 'Your ticket' : 'Your tickets'}
        </Text>
        <Text style={{ ...text.small, marginTop: '2px' }}>
          Show one QR code per person at the door, on your phone or printed.
        </Text>
        {tickets.map((ticket, index) => (
          <TicketBlock key={ticket.code} count={ticketCount} position={index + 1} ticket={ticket} />
        ))}
        {ticketsLeftOut > 0 && (
          <Text style={{ ...text.small, marginTop: '12px' }}>
            {ticketsLeftOut} more {ticketsLeftOut === 1 ? 'ticket is' : 'tickets are'} in the
            attached PDF.
          </Text>
        )}
      </Section>

      <Section style={{ ...section, paddingBottom: CARD_PADDING }}>
        <Hr style={rule} />
        <Text style={{ ...text.body, fontWeight: 700 }}>Good to know</Text>
        {minimumAge !== null && (
          <Fact label="Age limit">{minimumAge} and over. ID may be checked at the door.</Fact>
        )}
        <Fact label="Refunds">
          {refundPolicy}
          <br />
          <span style={{ color: COLORS.muted, fontSize: '14px' }}>
            Ask {buyerName}, who made the booking.
          </span>
        </Fact>
      </Section>
    </EmailLayout>
  );
}
