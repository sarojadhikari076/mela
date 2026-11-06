import { Block, Divider, Heading, Paragraph, SectionTitle } from '../components/blocks.js';
import {
  EventFactList,
  EventHero,
  type EmailTicket,
  type EventFacts,
} from '../components/event.js';
import { EmailLayout, type EmailSite } from '../components/layout.js';
import { CLASS, COLORS } from '../components/theme.js';

import { GoodToKnow, TicketList } from './order-email.js';

export type AttendeeEmailProps = EventFacts & {
  site: EmailSite;
  buyerName: string;
  organiserName: string;
  tickets: EmailTicket[];
  /** Tickets too many to show here, which are all in the attached PDF. */
  ticketsLeftOut: number;
  refundPolicy: string;
  minimumAge: number | null;
};

/**
 * For someone the buyer named. It holds only that person's tickets, with no prices, no address and
 * no link to the order, which would open everyone else's tickets too.
 */
export function AttendeeEmail({
  site,
  brand,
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
  return (
    <EmailLayout
      audience="buyer"
      brand={brand}
      footer={`Sold by ${organiserName}. TicketPulse issues these tickets on their behalf, and sent this because ${buyerName} gave us your address. Please keep this email private: anyone with its QR codes can use your tickets.`}
      hero={
        <EventHero
          eventName={eventName}
          eyebrow={`From ${buyerName}`}
          imageUrl={imageUrl}
          venueName={venueName}
          when={when}
        />
      }
      preview={`${buyerName} sent you tickets for ${eventName}.`}
      site={site}
    >
      <Block isFirst>
        <Heading>You’re going to {eventName}</Heading>
        <Paragraph>
          {buyerName} booked this and asked us to send it to you. Your{' '}
          {tickets.length + ticketsLeftOut === 1 ? 'ticket is' : 'tickets are'} below, and in the
          attached PDF.
        </Paragraph>
        <EventFactList
          calendarUrl={calendarUrl}
          directionsUrl={directionsUrl}
          venueAddress={venueAddress}
          venueName={venueName}
          when={when}
        />
      </Block>

      <Block>
        <Divider />
        <TicketList
          leftOutNote="in the attached PDF."
          tickets={tickets}
          ticketsLeftOut={ticketsLeftOut}
        />
      </Block>

      <Block isLast>
        <Divider />
        <SectionTitle>Good to know</SectionTitle>
        <GoodToKnow
          minimumAge={minimumAge}
          refundPolicy={
            <>
              {refundPolicy}
              <br />
              <span className={CLASS.muted} style={{ color: COLORS.muted, fontWeight: 400 }}>
                Ask {buyerName}, who made the booking.
              </span>
            </>
          }
        />
      </Block>
    </EmailLayout>
  );
}
