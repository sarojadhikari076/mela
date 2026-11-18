import { buttonVariants, Heading, Paragraph } from '@heroui/react';
import type { ReactNode } from 'react';

export type EventDetailsProps = {
  facts: { label: string; value: string }[];
  description: string;
  venue: string;
  address: string;
  directionsUrl?: string;
  venueActions?: ReactNode;
  more?: ReactNode;
  labels: { about: string; aboutRegion: string; location: string; directions: string };
};

/** Who may come and refunds, the event in its own words, then where it is (decision 791). */
export function EventDetails(props: EventDetailsProps) {
  const { facts, description, labels, more } = props;

  return (
    <div className="flex min-w-0 flex-col gap-10 @expanded:col-start-1 @expanded:row-start-2">
      {facts.length > 0 && (
        <dl className="grid grid-cols-2 gap-4 border-y border-separator py-5 @xl:grid-cols-3">
          {facts.map(({ label, value }) => (
            <div key={label} className="flex min-w-0 flex-col gap-0.5">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="text-sm break-words">{value}</dd>
            </div>
          ))}
        </dl>
      )}

      {description !== '' && (
        <section aria-label={labels.aboutRegion} className="flex flex-col gap-3">
          <Heading level={2} className="text-xl">
            {labels.about}
          </Heading>
          <Paragraph className="max-w-[65ch] whitespace-pre-line break-words text-pretty">
            {description}
          </Paragraph>
        </section>
      )}

      <VenueBlock {...props} />
      {more}
    </div>
  );
}

/** The venue once, with the way there: no embedded map, whose script costs more than it gives. */
function VenueBlock({ venue, address, directionsUrl, venueActions, labels }: EventDetailsProps) {
  return (
    <section aria-labelledby="venue-heading" className="flex flex-col gap-3" id="venue">
      <Heading className="text-xl" id="venue-heading" level={2}>
        {labels.location}
      </Heading>
      <div className="flex flex-col gap-0.5">
        <Paragraph className="font-semibold break-words">{venue}</Paragraph>
        {address !== '' && <Paragraph className="break-words text-muted">{address}</Paragraph>}
      </div>
      <div className="flex flex-wrap gap-2 empty:hidden">
        {directionsUrl !== undefined && (
          <a
            className={buttonVariants({ variant: 'secondary', size: 'sm' })}
            href={directionsUrl}
            rel="noreferrer"
            target="_blank"
          >
            {labels.directions}
          </a>
        )}
        {venueActions}
      </div>
    </section>
  );
}
