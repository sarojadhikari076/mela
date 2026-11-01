import type { ReactNode } from 'react';

export type EventPageTicket = {
  id: string;
  name: string;
  description: string;
  /** The all-in price, already formatted. */
  price: string;
  note: string | null;
};

export type EventPageSection = { title: string; tickets: EventPageTicket[] };

export type EventPageContent = {
  name: string;
  summary: string;
  description: string;
  coverImageUrl: string | null;
  when: string;
  venue: string;
  address: string;
  fromPrice: string | null;
  facts: { label: string; value: string }[];
  sections: EventPageSection[];
};

/**
 * What a buyer sees of an event, given text that's already worked out. Holds no data of its own,
 * so the dashboard's preview and the storefront can't show different things.
 */
export function EventPage({
  content: { name, summary, description, coverImageUrl, when, venue, address },
  content: { fromPrice, facts, sections },
  action,
}: {
  content: EventPageContent;
  /** Where the buy button goes, because only the storefront can really sell. */
  action?: ReactNode;
}) {
  return (
    <article className="flex flex-col gap-8 bg-background pb-8 text-foreground">
      {coverImageUrl ? (
        // A plain image, because the two apps configure Next's image optimiser differently.
        <img alt="" className="aspect-[2/1] w-full object-cover" src={coverImageUrl} />
      ) : (
        <div className="aspect-[3/1] w-full bg-surface" />
      )}

      <div className="flex flex-col gap-8 px-4 sm:px-8">
        <header className="flex flex-col gap-2">
          <p className="text-sm text-muted">{when}</p>
          <h1 className="text-3xl font-semibold break-words sm:text-4xl">{name}</h1>
          {summary && <p className="text-lg">{summary}</p>}
          <p className="text-sm text-muted">
            {[venue, address].filter((part) => part !== '').join(', ')}
          </p>
          {fromPrice && <p className="pt-2 font-semibold">{fromPrice}</p>}
        </header>

        {sections.length > 0 && (
          <section aria-label="Tickets" className="flex flex-col gap-6">
            {sections.map(({ title, tickets }) => (
              <div key={title} className="flex flex-col gap-2">
                <h2 className="text-sm font-semibold text-muted">{title}</h2>
                <ul className="flex flex-col divide-y divide-separator rounded-lg bg-surface">
                  {tickets.map((ticket) => (
                    <li key={ticket.id} className="flex items-start justify-between gap-4 p-4">
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="font-medium break-words">{ticket.name}</span>
                        {ticket.description && (
                          <span className="text-sm text-muted">{ticket.description}</span>
                        )}
                        {ticket.note && <span className="text-sm text-muted">{ticket.note}</span>}
                      </div>
                      <span className="shrink-0 font-semibold">{ticket.price}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {action}
          </section>
        )}

        {description && (
          <section aria-label="About this event" className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold">About this event</h2>
            <p className="whitespace-pre-line">{description}</p>
          </section>
        )}

        <dl className="grid gap-4 sm:grid-cols-2">
          {facts.map(({ label, value }) => (
            <div key={label} className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="text-sm break-words">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </article>
  );
}
