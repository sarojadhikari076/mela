import { Actions, Button, TextLink } from '../components/actions.js';
import { Block, Divider, Heading, Paragraph, SectionTitle, Steps } from '../components/blocks.js';
import { EventFactList, EventHero, type EventFacts } from '../components/event.js';
import { EmailLayout, type EmailSite } from '../components/layout.js';

export type EventReminderEmailProps = EventFacts & {
  site: EmailSite;
  firstName: string;
  organiserName: string;
  orderCode: string;
  /** How far off it is, such as "tomorrow" or "in 2 days". */
  startsIn: string;
  ticketCount: number;
  url: string;
  minimumAge: number | null;
};

/**
 * The day before, so a buyer has their tickets, the time and the way there to hand. No QR codes,
 * so a forwarded reminder can't let anyone in, and the button leads to the tickets.
 */
export function EventReminderEmail({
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
  startsIn,
  ticketCount,
  url,
  minimumAge,
}: EventReminderEmailProps) {
  const tickets = ticketCount === 1 ? 'your ticket' : `your ${String(ticketCount)} tickets`;

  return (
    <EmailLayout
      audience="buyer"
      brand={brand}
      footer={`Sold by ${organiserName}. You booked with this address, order ${orderCode}. We send one reminder before each event.`}
      hero={
        <EventHero
          eventName={eventName}
          eyebrow={`See you ${startsIn}`}
          imageUrl={imageUrl}
          venueName={venueName}
          when={when}
        />
      }
      label={orderCode}
      preview={`${eventName} is ${startsIn}. Your tickets, the time and the way there, all in one place.`}
      site={site}
    >
      <Block isFirst>
        <Heading>Nearly time, {firstName}</Heading>
        <Paragraph>
          {eventName} is {startsIn}. Keep {tickets} handy: the button opens them, ready to show at
          the door.
        </Paragraph>
        <Actions>
          <Button href={url}>Open your tickets</Button>
        </Actions>
        <EventFactList
          calendarUrl={calendarUrl}
          directionsUrl={directionsUrl}
          venueAddress={venueAddress}
          venueName={venueName}
          when={when}
        />
      </Block>
      <Block isLast>
        <Divider />
        <SectionTitle>Before you go</SectionTitle>
        <Steps
          steps={[
            {
              title: 'Have your tickets ready',
              detail:
                'Open them before you arrive, in case signal is poor at the gate. A printout works too.',
            },
            {
              title: 'One code per person',
              detail:
                'Each QR code lets one person in, once. Send friends their own from your tickets page.',
            },
            ...(minimumAge === null
              ? []
              : [
                  {
                    title: `Bring ID if you look under 25`,
                    detail: `It’s ${String(minimumAge)} and over, and the door may check.`,
                  },
                ]),
            {
              title: 'Plan the journey',
              detail: (
                <>
                  <TextLink href={directionsUrl}>Get directions</TextLink> to {venueName}.
                </>
              ),
            },
          ]}
        />
      </Block>
    </EmailLayout>
  );
}
