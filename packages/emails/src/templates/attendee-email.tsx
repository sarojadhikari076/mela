import { Block, Divider, Heading, Paragraph, SectionTitle } from '../components/blocks.js';
import {
  EventFactList,
  EventHero,
  type EmailTicket,
  type EventFacts,
} from '../components/event.js';
import { EmailLayout, type EmailSite } from '../components/layout.js';
import { CLASS, COLORS } from '../components/theme.js';
import { useWords } from '../i18n.js';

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
  const t = useWords();
  const words = {
    buyer: buyerName,
    event: eventName,
    organiser: organiserName,
    count: tickets.length + ticketsLeftOut,
  };

  return (
    <EmailLayout
      audience="buyer"
      brand={brand}
      footer={t('attendee.footer', words)}
      hero={
        <EventHero
          eventName={eventName}
          eyebrow={t('attendee.eyebrow', words)}
          imageUrl={imageUrl}
          venueName={venueName}
          when={when}
        />
      }
      preview={t('attendee.preview', words)}
      site={site}
    >
      <Block isFirst>
        <Heading as="h2">{t('attendee.heading', words)}</Heading>
        <Paragraph>{t('attendee.body', words)}</Paragraph>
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
        <TicketList leftOutIn="pdf" tickets={tickets} ticketsLeftOut={ticketsLeftOut} />
      </Block>

      <Block isLast>
        <Divider />
        <SectionTitle>{t('tickets.goodToKnow')}</SectionTitle>
        <GoodToKnow
          minimumAge={minimumAge}
          refundPolicy={
            <>
              {refundPolicy}
              <br />
              <span className={CLASS.muted} style={{ color: COLORS.muted, fontWeight: 400 }}>
                {t('attendee.askBuyer', words)}
              </span>
            </>
          }
        />
      </Block>
    </EmailLayout>
  );
}
