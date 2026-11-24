import { CHALLENGE_AGE } from '@mela/contracts';

import { Actions, Button, TextLink } from '../components/actions.js';
import { Block, Divider, Heading, Paragraph, SectionTitle, Steps } from '../components/blocks.js';
import { EventFactList, EventHero, type EventFacts } from '../components/event.js';
import { EmailLayout, type EmailSite } from '../components/layout.js';
import { useWords, type EmailTranslator } from '../i18n.js';

/** How far off the event is, by the calendar where it happens. */
export type StartsIn = { when: 'today' | 'tomorrow' } | { when: 'on'; date: string };

export type EventReminderEmailProps = EventFacts & {
  site: EmailSite;
  firstName: string;
  organiserName: string;
  orderCode: string;
  startsIn: StartsIn;
  ticketCount: number;
  url: string;
  minimumAge: number | null;
};

/** "tomorrow", "today" or "on Sun, 4 Jul 2027", or "भोलि" in Nepali, to set inside a sentence. */
export function startsInWords(t: EmailTranslator, startsIn: StartsIn): string {
  return t('reminder.startsIn', {
    when: startsIn.when,
    date: startsIn.when === 'on' ? startsIn.date : '',
  });
}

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
  const t = useWords();
  const words = {
    event: eventName,
    organiser: organiserName,
    code: orderCode,
    name: firstName,
    count: ticketCount,
    startsIn: startsInWords(t, startsIn),
  };

  return (
    <EmailLayout
      audience="buyer"
      brand={brand}
      footer={t('reminder.footer', words)}
      hero={
        <EventHero
          eventName={eventName}
          eyebrow={t('reminder.eyebrow', words)}
          imageUrl={imageUrl}
          venueName={venueName}
          when={when}
        />
      }
      label={orderCode}
      preview={t('reminder.preview', words)}
      site={site}
    >
      <Block isFirst>
        <Heading as="h2">{t('reminder.heading', words)}</Heading>
        <Paragraph>{t('reminder.body', words)}</Paragraph>
        <Actions>
          <Button href={url}>{t('reminder.openTickets')}</Button>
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
        <SectionTitle>{t('reminder.beforeYouGo')}</SectionTitle>
        <Steps
          steps={[
            { title: t('reminder.readyTitle'), detail: t('reminder.readyDetail') },
            { title: t('reminder.oneEachTitle'), detail: t('reminder.oneEachDetail') },
            ...(minimumAge === null
              ? []
              : [
                  {
                    title: t('reminder.idTitle', { challengeAge: CHALLENGE_AGE }),
                    detail: t('reminder.idDetail', { age: minimumAge }),
                  },
                ]),
            {
              title: t('reminder.journeyTitle'),
              detail: t.rich('reminder.journeyDetail', {
                venue: venueName,
                link: (chunks) => <TextLink href={directionsUrl}>{chunks}</TextLink>,
              }),
            },
          ]}
        />
      </Block>
    </EmailLayout>
  );
}
