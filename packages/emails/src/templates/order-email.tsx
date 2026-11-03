import { Button, Column, Hr, Img, Link, Row, Section, Text } from 'react-email';
import type { CSSProperties } from 'react';

import { CARD_PADDING, COLORS, EmailLayout, primaryButton, text } from './email-layout.js';

const QR_SIZE = 180;

export type OrderEmailTicket = {
  name: string;
  /** Read out at the door when a screen won't scan. */
  code: string;
  /** Which inline attachment holds its QR code. */
  imageId: string;
  /** Only when someone other than the buyer was named. */
  holderName: string | null;
};

export type OrderEmailLine = { name: string; quantity: number; choices: string[]; total: string };

export type OrderEmailProps = {
  firstName: string;
  eventName: string;
  organiserName: string;
  /** Null when the event has no artwork. */
  imageUrl: string | null;
  when: string;
  venueName: string;
  venueAddress: string;
  directionsUrl: string;
  calendarUrl: string;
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

const section: CSSProperties = { padding: `0 ${CARD_PADDING}` };
const rule: CSSProperties = { borderColor: COLORS.line, margin: '24px 0' };
const textLink: CSSProperties = { color: COLORS.ink, textDecoration: 'underline' };

export function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Section style={{ marginTop: '16px' }}>
      <Text style={text.label}>{label}</Text>
      <Text style={{ ...text.body, marginTop: '2px' }}>{children}</Text>
    </Section>
  );
}

/** The code stays as text, so an email with images blocked still gets someone in. */
export function TicketBlock({
  ticket: { name, code, imageId, holderName },
  position,
  count,
}: {
  ticket: OrderEmailTicket;
  position: number;
  count: number;
}) {
  return (
    <Section
      style={{
        border: `1px dashed ${COLORS.line}`,
        borderRadius: '8px',
        marginTop: '12px',
        padding: '20px',
        textAlign: 'center',
      }}
    >
      <Text style={{ ...text.body, fontWeight: 600 }}>{name}</Text>
      {holderName && <Text style={text.body}>For {holderName}</Text>}
      <Text style={text.small}>
        Ticket {position} of {count}
      </Text>
      <Img
        alt={`QR code for ${name}`}
        height={QR_SIZE}
        src={`cid:${imageId}`}
        style={{ display: 'block', margin: '16px auto 12px' }}
        width={QR_SIZE}
      />
      <Text style={text.label}>Door code</Text>
      <Text
        style={{
          ...text.body,
          fontFamily: 'SFMono-Regular, Menlo, Consolas, monospace',
          fontWeight: 600,
          letterSpacing: '0.08em',
        }}
      >
        {code}
      </Text>
    </Section>
  );
}

function SummaryRow({
  label,
  detail,
  value,
  isStrong = false,
}: {
  label: string;
  detail?: string;
  value: string;
  isStrong?: boolean;
}) {
  const weight = isStrong ? { fontWeight: 700 } : {};

  return (
    <Row style={{ marginTop: '8px' }}>
      <Column>
        <Text style={{ ...text.body, ...weight }}>{label}</Text>
        {detail && <Text style={text.small}>{detail}</Text>}
      </Column>
      <Column align="right" style={{ verticalAlign: 'top', width: '96px' }}>
        <Text style={{ ...text.body, ...weight, textAlign: 'right' }}>{value}</Text>
      </Column>
    </Row>
  );
}

/**
 * Ordered by what a buyer needs at each moment: that it worked, when and where to go, the tickets
 * themselves, then the receipt. The organiser is named as the seller, because they are one.
 */
export function OrderEmail({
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
  const ticketCount = tickets.length + ticketsLeftOut;

  return (
    <EmailLayout
      footer={`${isGuest ? 'Given' : 'Sold'} by ${organiserName}. TicketPulse issues these tickets on their behalf. Please keep this email private: anyone with its link or QR codes can use your tickets.`}
      preview={
        isGuest
          ? `${organiserName} has put you on the guest list for ${eventName}.`
          : `You're going to ${eventName}. Order ${orderCode}.`
      }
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
        <Text style={text.heading}>
          {isGuest ? `You're on the guest list, ${firstName}!` : `You're going, ${firstName}!`}
        </Text>
        <Text style={{ ...text.body, marginTop: '8px' }}>
          {isGuest
            ? `${organiserName} has put you on the guest list for ${eventName}.`
            : `Your order for ${eventName} is confirmed.`}
        </Text>
        <Button href={url} style={{ ...primaryButton, marginTop: '20px' }}>
          View your tickets
        </Button>
        <Hr style={rule} />
        <Text style={text.label}>Event</Text>
        <Text style={{ ...text.body, fontWeight: 600, marginTop: '2px' }}>{eventName}</Text>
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

      {ticketCount > 0 && (
        <Section style={section}>
          <Hr style={rule} />
          <Text style={{ ...text.body, fontWeight: 700 }}>Your tickets</Text>
          <Text style={{ ...text.small, marginTop: '2px' }}>
            Show one QR code per person at the door, on your phone or printed.
          </Text>
          {tickets.map((ticket, index) => (
            <TicketBlock
              key={ticket.code}
              count={ticketCount}
              position={index + 1}
              ticket={ticket}
            />
          ))}
          {ticketsLeftOut > 0 && (
            <Text style={{ ...text.small, marginTop: '12px' }}>
              {ticketsLeftOut} more {ticketsLeftOut === 1 ? 'ticket is' : 'tickets are'} on{' '}
              <Link href={url} style={textLink}>
                your tickets page
              </Link>
              .
            </Text>
          )}
        </Section>
      )}

      {!isGuest && (
        <Section style={section}>
          <Hr style={rule} />
          <Text style={{ ...text.body, fontWeight: 700 }}>Order {orderCode}</Text>
          <Text style={{ ...text.small, marginBottom: '8px', marginTop: '2px' }}>
            Paid {paidOn}
          </Text>
          {lines.map(({ name, quantity, choices, total: lineTotal }) => (
            <SummaryRow
              key={`${name}-${choices.join()}`}
              label={`${String(quantity)} × ${name}`}
              value={lineTotal}
              {...(choices.length > 0 && { detail: choices.join(', ') })}
            />
          ))}
          {bookingFee && <SummaryRow label="Booking fee" value={bookingFee} />}
          <Hr style={{ ...rule, margin: '12px 0 4px' }} />
          <SummaryRow isStrong label="Total" value={total} />
          {vat && <Text style={{ ...text.small, marginTop: '4px' }}>Includes {vat} VAT</Text>}
        </Section>
      )}

      <Section style={{ ...section, paddingBottom: CARD_PADDING }}>
        <Hr style={rule} />
        <Text style={{ ...text.body, fontWeight: 700 }}>Good to know</Text>
        {minimumAge !== null && (
          <Fact label="Age limit">{minimumAge} and over. ID may be checked at the door.</Fact>
        )}
        {!isGuest && <Fact label="Refunds">{refundPolicy}</Fact>}
      </Section>
    </EmailLayout>
  );
}
