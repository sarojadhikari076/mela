import { Heading, Link, Paragraph } from '@heroui/react';
import type { BrandColorId } from '@mela/contracts';
import type { EventDate } from '@mela/i18n';
import type { ComponentType, ReactNode } from 'react';

export type EventPageTicket = {
  id: string;
  name: string;
  description: string;
  /** The all-in price, already formatted. */
  price: string;
  /** Anything else worth knowing, such as when it goes on sale. */
  note: string | null;
  /** Why it can't be bought right now, shown where the quantity would be. */
  availability: string | null;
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
  /** With Nepal's date for an event there, shown on a line of its own (decision 603). */
  when: EventDate;
  venue: string;
  address: string;
  facts: { label: string; value: string }[];
  /** Quick actions under the title, such as adding it to a calendar. */
  links?: { label: string; href: string }[];
};

/** One of the page's images. It fills its box, which sets the size and shape. */
export type EventImageProps = {
  src: string;
  /** How wide it shows, as for `<img sizes>`, so a resizing image can fetch no more than that. */
  sizes: string;
  /** The page's largest image, worth fetching before anything else. */
  isPriority?: boolean;
};

/**
 * The image the dashboard's preview uses. The storefront passes one that resizes for each screen,
 * which needs its own app's image settings (doc 14, decision 288).
 */
function PlainImage({ src, isPriority = false }: EventImageProps) {
  return (
    <img
      alt=""
      className="absolute inset-0 size-full object-cover"
      fetchPriority={isPriority ? 'high' : 'auto'}
      src={src}
    />
  );
}

export type TicketRowProps = { ticket: EventPageTicket; feesNote: string };

function TicketRow({ ticket, feesNote }: TicketRowProps) {
  const { name, description, price, note, availability, quantity, options } = ticket;
  const isUnavailable = availability !== null;

  return (
    <li
      className={`grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-6 gap-y-3 p-4 @medium:p-5 @xl:grid-cols-[minmax(0,1fr)_auto_9rem] @xl:items-center ${
        isUnavailable ? 'bg-surface/50' : ''
      }`}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <span className={`font-semibold break-words ${isUnavailable ? 'text-muted' : ''}`}>
          {name}
        </span>
        {description && <span className="text-sm text-muted">{description}</span>}
        {note && <span className="text-sm text-muted">{note}</span>}
      </div>
      <div className="flex flex-col items-end">
        <span className={`font-semibold tabular-nums ${isUnavailable ? 'text-muted' : ''}`}>
          {price}
        </span>
        {!isUnavailable && <span className="text-xs text-muted">{feesNote}</span>}
      </div>
      <div className="col-span-2 flex justify-end @xl:col-span-1">
        {isUnavailable ? (
          <span className="text-sm font-medium text-muted">{availability}</span>
        ) : (
          quantity
        )}
      </div>
      {options && <div className="col-span-full">{options}</div>}
    </li>
  );
}

export type EventTicketListProps = {
  sections: EventPageSection[];
  footer?: ReactNode;
  /** Under each price, saying it is all in: "incl. fees" unless a page in another language says. */
  feesNote?: string;
};

/** The buyer's list of tickets. It's separate because the storefront streams it in live. */
export function EventTicketList({
  sections,
  footer,
  feesNote = 'incl. fees',
}: EventTicketListProps) {
  return (
    <div className="flex flex-col gap-8">
      {sections.map(({ title, tickets }) => (
        <div key={title} className="flex flex-col gap-3">
          <Heading level={3} className="text-sm font-semibold text-muted">
            {title}
          </Heading>
          <ul className="flex flex-col divide-y divide-separator overflow-hidden rounded-lg border border-border bg-surface">
            {tickets.map((ticket) => (
              <TicketRow key={ticket.id} feesNote={feesNote} ticket={ticket} />
            ))}
          </ul>
        </div>
      ))}
      {footer && (
        <Paragraph size="sm" className="text-center text-muted">
          {footer}
        </Paragraph>
      )}
    </div>
  );
}

/**
 * The page's own words, for a buyer reading another language (decision 440). English when left
 * out, as the dashboard's preview leaves them. `byline` is whole, because not every language puts
 * the organiser's name after "by".
 */
export type EventPageLabels = {
  tickets: string;
  about: string;
  aboutRegion: string;
  location: string;
  byline: string;
};

export type EventPageProps = {
  content: EventPageContent;
  labels?: EventPageLabels;
  fromPrice: ReactNode;
  /** Passed in so the storefront can stream live availability into a static page. */
  tickets: ReactNode;
  Image?: ComponentType<EventImageProps>;
  /** The organiser's colour, which accents the page and fills the glow with no artwork. */
  brand?: BrandColorId;
};

/**
 * What a buyer sees of an event, given text that's already worked out. Holds no data of its own,
 * so the dashboard's preview and the storefront can't show different things. One column, so tickets
 * run edge to edge. It follows its own width, not the window's, because the preview is narrower
 * than the page it sits on.
 */
export function EventPage({
  content: { name, summary, description, coverImageUrl, logoImageUrl, organiser },
  content: { when, venue, address, facts, links = [] },
  fromPrice,
  tickets,
  Image = PlainImage,
  brand,
  labels = {
    tickets: 'Tickets',
    about: 'About',
    aboutRegion: 'About this event',
    location: 'Location',
    byline: `By ${organiser}`,
  },
}: EventPageProps) {
  /*
   * `isolate` below is for the brand glow, which sits at `-z-10` and would otherwise fall behind
   * the page itself. It also means anything `fixed` inside here — the storefront's sticky basket
   * bar arrives through `tickets` — is pinned to the window but stacked *within* this article,
   * so it cannot paint over a later sibling on the page. `z-10` lifts the whole article above
   * whatever follows it, which is what puts the bar back on top: without it, the event page's
   * "Report a problem" panel is drawn over the Continue button.
   */
  return (
    <article
      /*
       * `overflow-clip`, not `overflow-hidden`: the glow below is `scale-110`, so it reaches 5%
       * past each edge, and a hidden box with overflow is still a scroll container. Jumping to
       * `#tickets` or focusing a quantity button would scroll it 19px right and leave it there,
       * which on a phone eats the whole left gutter and cuts the headings. `clip` never scrolls.
       */
      className="@container relative isolate z-10 overflow-clip bg-background text-foreground"
      data-brand={brand}
    >
      {coverImageUrl ? (
        // The artwork brings the colour, blurred behind the top of the page (doc 04). Blurred this
        // much, a thumbnail looks the same as the full image, at a fraction of the bytes.
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[30rem] scale-110 opacity-30 blur-[64px] [mask-image:linear-gradient(to_bottom,black,transparent)] dark:opacity-50"
        >
          <Image sizes="64px" src={coverImageUrl} />
        </div>
      ) : (
        // No artwork, so the organiser's colour fills the glow instead.
        <div
          aria-hidden
          className="brand-glow pointer-events-none absolute inset-x-0 top-0 -z-10 h-[30rem] opacity-30 [mask-image:linear-gradient(to_bottom,black,transparent)] dark:opacity-40"
        />
      )}

      <div className="mx-auto flex w-full max-w-site flex-col gap-10 px-4 py-6 @medium:px-8 @medium:py-10">
        {coverImageUrl ? (
          <div className="relative aspect-[5/2] max-h-96 w-full overflow-hidden rounded-lg">
            <Image
              isPriority
              sizes="(min-width: 64rem) 60rem, calc(100vw - 2rem)"
              src={coverImageUrl}
            />
          </div>
        ) : null}

        <header className="flex flex-col gap-4">
          <div className="flex flex-col gap-3">
            {/* The date on a line of its own: with the venue beside it, both wrapped on a phone. */}
            <div className="flex flex-col gap-0.5">
              <Paragraph size="sm" className="font-medium">
                {when.text}
              </Paragraph>
              <Paragraph size="sm" className="text-muted">
                {when.also !== null && `${when.also} · `}
                {venue}
              </Paragraph>
            </div>
            {/*
              **Measured against this page's own width, not the window's.** The storefront gives
              it the whole window, but the dashboard's Preview gives it a column beside a form,
              and a 48px headline in a 296px column breaks "RIVERSIDE" into "RIVERSI" over "DE".
              `break-words` is right either way -- a word that cannot fit has to go somewhere --
              but it should not be reached because the type is sized for a screen the component
              was never given. The root is already a `@container` (doc 04, decision 394).
            */}
            <Heading level={1} className="text-3xl leading-[1.05] break-words @medium:text-5xl">
              {name}
            </Heading>
            {summary && (
              <Paragraph className="max-w-2xl text-lg text-pretty text-muted">{summary}</Paragraph>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <div className="flex items-center gap-2">
              {logoImageUrl && (
                <span className="relative size-7 shrink-0 overflow-hidden rounded-full">
                  <Image sizes="28px" src={logoImageUrl} />
                </span>
              )}
              <Paragraph size="sm">{labels.byline}</Paragraph>
            </div>
            {links.map(({ label, href }) => (
              <Link
                key={label}
                className="text-sm text-link"
                href={href}
                rel="noreferrer"
                target="_blank"
              >
                {label}
              </Link>
            ))}
          </div>
          <div className="min-h-6 font-semibold">{fromPrice}</div>
        </header>

        {/* Where, who may come and whether it can be refunded, before anyone chooses a ticket. */}
        <dl className="grid gap-4 border-y border-separator py-5 @xl:grid-cols-3">
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-muted">{labels.location}</dt>
            <dd className="text-sm break-words">{[venue, address].join(', ')}</dd>
          </div>
          {facts.map(({ label, value }) => (
            <div key={label} className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="text-sm break-words">{value}</dd>
            </div>
          ))}
        </dl>

        <section
          aria-label={labels.tickets}
          className="flex scroll-mt-20 flex-col gap-4"
          id="tickets"
        >
          <Heading level={2} className="text-xl">
            {labels.tickets}
          </Heading>
          {tickets}
        </section>

        {description && (
          <section aria-label={labels.aboutRegion} className="flex flex-col gap-3">
            <Heading level={2} className="text-xl">
              {labels.about}
            </Heading>
            <Paragraph className="max-w-3xl whitespace-pre-line break-words text-pretty">
              {description}
            </Paragraph>
          </section>
        )}
      </div>
    </article>
  );
}
