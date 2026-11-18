import { chipVariants, Heading, Paragraph } from '@heroui/react';
import type { ReactNode } from 'react';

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

/**
 * `list` boxes each category, as the dashboard's preview has it. `panel` is the storefront's
 * (decision 791): the quantity under the price, so a row is one line shorter on a phone, and no box
 * of its own inside the ticket panel.
 */
type TicketDensity = 'list' | 'panel';

type TicketRowProps = {
  ticket: EventPageTicket;
  feesNote: string | null;
  density: TicketDensity;
};

const STATE_CHIP = chipVariants({ size: 'sm', variant: 'secondary' });

const ROW_LAYOUT = {
  panel: 'gap-x-4 gap-y-3 py-4',
  list: 'gap-x-6 gap-y-3 p-4 @medium:p-5 @xl:grid-cols-[minmax(0,1fr)_auto_9rem] @xl:items-center',
} as const;

/** Unavailable is a state, so it reads as a chip at a glance rather than as muted words. */
function TicketControl({ availability, quantity }: EventPageTicket) {
  return availability === null ? (
    quantity
  ) : (
    <span className={STATE_CHIP.base()}>
      <span className={STATE_CHIP.label()}>{availability}</span>
    </span>
  );
}

/** The ticket's name, what it is, and anything else worth knowing. */
function TicketText({ ticket, density }: Omit<TicketRowProps, 'feesNote'>) {
  const { name, description, note, availability } = ticket;

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className={`font-semibold break-words ${availability === null ? '' : 'text-muted'}`}>
        {name}
      </span>
      {description !== '' && (
        <span className={`text-sm text-muted ${density === 'panel' ? 'line-clamp-2' : ''}`}>
          {description}
        </span>
      )}
      {note !== null && <span className="text-sm text-muted">{note}</span>}
    </div>
  );
}

function TicketRow({ ticket, feesNote, density }: TicketRowProps) {
  const { price, availability, options } = ticket;
  const isUnavailable = availability !== null;
  const isPanel = density === 'panel';
  const control = <TicketControl {...ticket} />;

  return (
    <li
      className={`grid grid-cols-[minmax(0,1fr)_auto] items-start ${ROW_LAYOUT[density]} ${
        isUnavailable && !isPanel ? 'bg-surface/50' : ''
      }`}
    >
      <TicketText density={density} ticket={ticket} />
      <div className="flex flex-col items-end gap-2">
        <span className={`font-semibold tabular-nums ${isUnavailable ? 'text-muted' : ''}`}>
          {price}
        </span>
        {!isUnavailable && feesNote !== null && (
          <span className="text-xs text-muted">{feesNote}</span>
        )}
        {isPanel && control}
      </div>
      {!isPanel && <div className="col-span-2 flex justify-end @xl:col-span-1">{control}</div>}
      {options !== undefined && options !== false && <div className="col-span-full">{options}</div>}
    </li>
  );
}

export type EventTicketListProps = {
  sections: EventPageSection[];
  footer?: ReactNode;
  /** Under each price, saying it is all in. The storefront says it once, over the list instead. */
  feesNote?: string | null;
  density?: TicketDensity;
};

/** The buyer's list of tickets. It's separate because the storefront streams it in live. */
export function EventTicketList({
  sections,
  footer,
  feesNote = null,
  density = 'list',
}: EventTicketListProps) {
  const isPanel = density === 'panel';

  return (
    <div className={`flex flex-col ${isPanel ? 'gap-6' : 'gap-8'}`}>
      {sections.map(({ title, tickets }) => (
        <div key={title} className={`flex flex-col ${isPanel ? 'gap-1' : 'gap-3'}`}>
          <Heading level={3} className="text-sm font-semibold text-muted">
            {title}
          </Heading>
          <ul
            className={
              isPanel
                ? 'flex flex-col divide-y divide-separator'
                : 'flex flex-col divide-y divide-separator overflow-hidden rounded-lg border border-border bg-surface'
            }
          >
            {tickets.map((ticket) => (
              <TicketRow key={ticket.id} density={density} feesNote={feesNote} ticket={ticket} />
            ))}
          </ul>
        </div>
      ))}
      {footer !== undefined && (
        <Paragraph size="sm" className="text-center text-muted">
          {footer}
        </Paragraph>
      )}
    </div>
  );
}
