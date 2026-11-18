import { Heading, Link, Paragraph } from '@heroui/react';
import type { BrandColorId } from '@mela/contracts';
import type { EventDate } from '@mela/i18n';
import type { ComponentType, ReactNode } from 'react';

import { EventDetails } from './event-details.js';
import { PosterFallback } from './poster-fallback.js';

export type EventPageContent = {
  id?: string;
  name: string;
  summary: string;
  description: string;
  coverImageUrl: string | null;
  logoImageUrl: string | null;
  organiser: string;
  /** The organiser's own page, where the storefront has one. */
  organiserHref?: string;
  /** With Nepal's date for an event there (decision 603). */
  when: EventDate;
  venue: string;
  address: string;
  /** A map search for the venue, offered in its block. */
  directionsUrl?: string;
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

/**
 * The page's own words, for a buyer reading another language (decision 440). English when left
 * out, as the dashboard's preview leaves them. `byline` is whole, because not every language puts
 * the organiser's name after "by".
 */
export type EventPageLabels = {
  tickets: string;
  about: string;
  aboutRegion: string;
  /** The venue block's heading. */
  location: string;
  byline: string;
  directions?: string;
};

export type EventPageProps = {
  content: EventPageContent;
  labels?: EventPageLabels;
  /** A line under the title, such as "From £20, all fees included". The storefront's basket says it. */
  fromPrice?: ReactNode;
  /** Passed in so the storefront can stream live availability into a static page. */
  tickets: ReactNode;
  /** Said once over the tickets, such as "Prices include all fees." */
  ticketsNote?: string;
  /** Beside the byline, after the links: the storefront's Share. */
  actions?: ReactNode;
  /** Beside Directions in the venue block: the storefront's Copy address. */
  venueActions?: ReactNode;
  /** Under the details: the lineup, the organiser and help, which only the storefront has. */
  more?: ReactNode;
  Image?: ComponentType<EventImageProps>;
  /** The organiser's colour, which accents the page and fills the glow with no artwork. */
  brand?: BrandColorId;
};

const DEFAULT_LABELS: EventPageLabels = {
  tickets: 'Tickets',
  about: 'About',
  aboutRegion: 'About this event',
  location: 'Venue',
  byline: 'By the organiser',
  directions: 'Directions',
};

type PartProps = EventPageProps & {
  Image: ComponentType<EventImageProps>;
  labels: EventPageLabels;
};

/** The cover, or a typographic poster in its place, then the date, name and who is putting it on. */
function EventHero({ content, labels, Image, actions, fromPrice }: PartProps) {
  const { name, summary, coverImageUrl, logoImageUrl, organiserHref, when, links = [] } = content;

  return (
    <div className="flex min-w-0 flex-col gap-6">
      {/* The page's largest picture, so it is fetched first: the storefront's LCP. */}
      <div
        className={`relative -mx-4 overflow-hidden @medium:mx-0 @medium:rounded-lg ${
          coverImageUrl === null ? 'aspect-[5/2] @expanded:aspect-video' : 'aspect-video'
        }`}
      >
        {coverImageUrl === null ? (
          <PosterFallback
            id={content.id ?? name}
            name={name}
            nameClassName="hidden @expanded:line-clamp-3"
          />
        ) : (
          <Image
            isPriority
            sizes="(min-width: 1200px) 680px, (min-width: 840px) 58vw, 100vw"
            src={coverImageUrl}
          />
        )}
      </div>

      <header className="flex flex-col gap-3">
        <Paragraph size="sm" className="flex flex-col font-medium @expanded:flex-row">
          <span>{when.text}</span>
          {when.also !== null && (
            <span className="text-muted">
              <span aria-hidden className="hidden @expanded:inline">
                {' · '}
              </span>
              {when.also}
            </span>
          )}
        </Paragraph>
        {/* Sized by this page's own width: the dashboard's preview is a column beside a form. */}
        <Heading level={1} className="text-3xl leading-[1.05] break-words @medium:text-5xl">
          {name}
        </Heading>
        {summary !== '' && (
          <Paragraph className="max-w-2xl text-lg text-pretty text-muted">{summary}</Paragraph>
        )}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <div className="flex min-h-11 items-center gap-2">
            {logoImageUrl !== null && (
              <span className="relative size-7 shrink-0 overflow-hidden rounded-full">
                <Image sizes="28px" src={logoImageUrl} />
              </span>
            )}
            {organiserHref === undefined ? (
              <Paragraph size="sm">{labels.byline}</Paragraph>
            ) : (
              <Link className="text-sm text-foreground text-link" href={organiserHref}>
                {labels.byline}
              </Link>
            )}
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
          {actions}
        </div>
        {fromPrice !== undefined && <div className="min-h-6 font-semibold">{fromPrice}</div>}
      </header>
    </div>
  );
}

/**
 * The tickets: straight after the title in one column, and a panel that stays in view beside the
 * details in two, scrolling inside itself when the list is long (decision 791).
 */
function TicketPanel({ labels, tickets, ticketsNote }: PartProps) {
  return (
    <section
      aria-label={labels.tickets}
      className="flex scroll-mt-20 flex-col gap-3 @expanded:sticky @expanded:top-20 @expanded:col-start-2 @expanded:row-span-2 @expanded:row-start-1 @expanded:max-h-[calc(100dvh-6.5rem)] @expanded:overflow-hidden @expanded:rounded-xl @expanded:border @expanded:border-separator @expanded:bg-surface"
      id="tickets"
    >
      <header className="flex flex-col gap-0.5 @expanded:px-5 @expanded:pt-5">
        <Heading level={2} className="text-xl">
          {labels.tickets}
        </Heading>
        {ticketsNote !== undefined && (
          <Paragraph size="sm" className="text-muted">
            {ticketsNote}
          </Paragraph>
        )}
      </header>
      <div className="flex min-h-0 flex-col @expanded:flex-1 @expanded:overflow-y-auto @expanded:px-5 @expanded:pb-5">
        {tickets}
      </div>
    </section>
  );
}

/**
 * What a buyer sees of an event, given text that's already worked out. Holds no data of its own,
 * so the dashboard's preview and the storefront can't show different things. It follows its own
 * width, not the window's, because the preview is narrower than the page it sits on.
 *
 * The DOM runs hero, tickets, details, which is the one-column order, so a keyboard meets the
 * tickets where a phone shows them; two columns place the panel beside both.
 */
export function EventPage(props: EventPageProps) {
  const { content, brand } = props;
  const labels = props.labels ?? DEFAULT_LABELS;
  const parts = { ...props, Image: props.Image ?? PlainImage, labels };

  /*
   * `isolate` is for the brand glow, which sits at `-z-10` and would otherwise fall behind the page.
   * `overflow-clip`, not `overflow-hidden`: the glow is `scale-110`, and a hidden box with overflow
   * is a scroll container, which both scrolls sideways on a focus and stops the panel sticking.
   * `z-10` keeps the storefront's fixed basket bar, which arrives through `tickets`, above whatever
   * follows the article.
   */
  return (
    <article
      className="@container relative isolate z-10 overflow-clip bg-background text-foreground"
      data-brand={brand}
    >
      {content.coverImageUrl === null ? (
        <div
          aria-hidden
          className="brand-glow pointer-events-none absolute inset-x-0 top-0 -z-10 h-[30rem] opacity-30 [mask-image:linear-gradient(to_bottom,black,transparent)] dark:opacity-40"
        />
      ) : (
        // The artwork brings the colour, blurred behind the top of the page (doc 04).
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[30rem] scale-110 opacity-30 blur-[64px] [mask-image:linear-gradient(to_bottom,black,transparent)] dark:opacity-50"
        >
          <parts.Image sizes="64px" src={content.coverImageUrl} />
        </div>
      )}

      <div className="mx-auto grid w-full max-w-site grid-cols-1 gap-10 px-4 pt-0 pb-6 @medium:px-8 @medium:py-10 @expanded:grid-cols-[minmax(0,7fr)_minmax(20rem,5fr)] @expanded:grid-rows-[auto_1fr] @expanded:items-start">
        <EventHero {...parts} />
        <TicketPanel {...parts} />
        <EventDetails
          {...content}
          labels={{ ...labels, directions: labels.directions ?? 'Directions' }}
          more={props.more}
          venueActions={props.venueActions}
        />
      </div>
    </article>
  );
}
