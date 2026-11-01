import type { RefundPolicy } from '@ticketpulse/contracts';
import type { ReactNode } from 'react';

export const REFUND_POLICY_LABELS: Record<RefundPolicy, string> = {
  NO_REFUNDS: 'No refunds',
  UP_TO_7_DAYS: 'Refunds up to 7 days before',
  UP_TO_14_DAYS: 'Refunds up to 14 days before',
  UP_TO_30_DAYS: 'Refunds up to 30 days before',
  CUSTOM: 'My own policy',
};

export type EventPageTicket = {
  id: string;
  name: string;
  description: string;
  /** The all-in price, already formatted. */
  price: string;
  note: string | null;
  /** How a buyer chooses how many, when they can. */
  quantity?: ReactNode;
  /** What's asked once a buyer has chosen some. */
  options?: ReactNode;
};

export type EventPageSection = { title: string; tickets: EventPageTicket[] };

export type EventPageContent = {
  name: string;
  summary: string;
  description: string;
  coverImageUrl: string | null;
  logoImageUrl: string | null;
  organiser: string;
  when: string;
  venue: string;
  address: string;
  facts: { label: string; value: string }[];
};

/** The buyer's list of tickets. It's separate because the storefront streams it in live. */
export function EventTicketList({
  sections,
  footer,
}: {
  sections: EventPageSection[];
  footer?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-6">
      {sections.map(({ title, tickets }) => (
        <div key={title} className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-muted">{title}</h3>
          <ul className="flex flex-col divide-y divide-separator rounded-lg bg-surface">
            {tickets.map((ticket) => (
              <li key={ticket.id} className="flex flex-wrap items-start justify-between gap-4 p-4">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="font-medium break-words">{ticket.name}</span>
                  {ticket.description && (
                    <span className="text-sm text-muted">{ticket.description}</span>
                  )}
                  {ticket.note && <span className="text-sm text-muted">{ticket.note}</span>}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2">
                  <span className="font-semibold">{ticket.price}</span>
                  {ticket.quantity}
                </div>
                {ticket.options && <div className="basis-full">{ticket.options}</div>}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {footer && <p className="text-center text-sm text-muted">{footer}</p>}
    </div>
  );
}

/**
 * What a buyer sees of an event, given text that's already worked out. Holds no data of its own,
 * so the dashboard's preview and the storefront can't show different things. Its columns follow
 * its own width, not the window's, because the preview is narrower than the page it sits on.
 */
export function EventPage({
  content: { name, summary, description, coverImageUrl, logoImageUrl, organiser },
  content: { when, venue, address, facts },
  fromPrice,
  tickets,
}: {
  content: EventPageContent;
  fromPrice: ReactNode;
  /** Passed in so the storefront can stream live availability into a static page. */
  tickets: ReactNode;
}) {
  return (
    <article className="@container flex flex-col gap-8 bg-background pb-8 text-foreground">
      {coverImageUrl ? (
        // A plain image, because the two apps can't share one Next image configuration.
        <img
          alt=""
          className="aspect-[2/1] max-h-[28rem] w-full object-cover"
          fetchPriority="high"
          src={coverImageUrl}
        />
      ) : (
        <div className="aspect-[3/1] max-h-64 w-full bg-surface" />
      )}

      <div className="grid gap-8 px-4 sm:px-8 @3xl:grid-cols-[minmax(0,1fr)_22rem] @3xl:items-start">
        <header className="flex flex-col gap-2">
          <p className="text-sm text-muted">{when}</p>
          <h1 className="text-3xl font-semibold break-words sm:text-4xl">{name}</h1>
          {summary && <p className="text-lg">{summary}</p>}
          <p className="text-sm text-muted">
            {[venue, address].filter((part) => part !== '').join(', ')}
          </p>
          <div className="flex items-center gap-2 pt-1">
            {logoImageUrl && (
              <img alt="" className="size-8 rounded-full object-cover" src={logoImageUrl} />
            )}
            <p className="text-sm">By {organiser}</p>
          </div>
          <div className="min-h-6 pt-2 font-semibold">{fromPrice}</div>
        </header>

        <section
          aria-label="Tickets"
          className="flex scroll-mt-4 flex-col gap-3 @3xl:sticky @3xl:top-4 @3xl:col-start-2 @3xl:row-span-2 @3xl:row-start-1"
          id="tickets"
        >
          <h2 className="text-lg font-semibold">Tickets</h2>
          {tickets}
        </section>

        <div className="flex min-w-0 flex-col gap-8">
          {description && (
            <section aria-label="About this event" className="flex flex-col gap-2">
              <h2 className="text-lg font-semibold">About</h2>
              <p className="whitespace-pre-line break-words">{description}</p>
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
      </div>
    </article>
  );
}
