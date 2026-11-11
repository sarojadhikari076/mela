'use client';

import { Card, Paragraph } from '@heroui/react';
import type { BrandColorId, CategoryView, EventView, TicketTypeView } from '@mela/contracts';
import { EventPage, EventTicketList, Segmented, type SegmentedOption } from '@mela/ui';
import { useState } from 'react';

import { buildEventPage } from '../../lib/event-preview';

import { EventForm } from './event-form';
import { toFormValues, type EventFormValues } from './event-form-values';

type Pane = 'edit' | 'preview';

const PANES: readonly SegmentedOption[] = [
  { id: 'edit', label: 'Edit' },
  { id: 'preview', label: 'Preview' },
];

export type EventPreviewWorkspaceProps = {
  organizationId: string;
  event: EventView;
  categories: CategoryView[];
  tickets: TicketTypeView[];
  canEdit: boolean;
  organiser: string;
  /** The organisation's colour, so the preview is accented exactly as the live page is. */
  brand: BrandColorId;
  /** Formatted on the server, because browsers name timezones differently. */
  savedWhen: string;
};

export function EventPreviewWorkspace({
  organizationId,
  event,
  categories,
  tickets,
  canEdit,
  savedWhen,
  organiser,
  brand,
}: EventPreviewWorkspaceProps) {
  const saved = toFormValues(event);
  const [values, setValues] = useState<EventFormValues>(saved);
  const [pane, setPane] = useState<Pane>('preview');
  const isDateUnchanged = values.startsAt === saved.startsAt && values.timezone === saved.timezone;
  const content = buildEventPage({
    values: { ...values, feeMode: values.feeMode },
    event,
    organiser,
    categories,
    tickets,
    savedWhen: isDateUnchanged ? savedWhen : undefined,
  });

  return (
    /*
     * **The split is this workspace's own width, not the window's** (doc 04, decision 394). A
     * 1024px window on an iPad is 1024 less a 240px sidebar and 48px of padding, so a window
     * breakpoint there would hand the preview 296px of 736: a form and a sliver, with the event's
     * name broken across four lines. The form is a fixed 26rem, so the two of them need 840px
     * before the preview has a column worth reading, and `--container-expanded` is exactly that
     * number.
     */
    <div className="@container/workspace flex flex-col gap-4">
      {canEdit && (
        // One choice of two, so a segmented control: the chosen pane is announced as pressed.
        <div className="flex @expanded/workspace:hidden">
          <Segmented
            label="Show"
            options={PANES}
            value={pane}
            onChange={(id) => {
              setPane(id as Pane);
            }}
          />
        </div>
      )}
      <div
        className={
          canEdit
            ? 'grid items-start gap-6 @expanded/workspace:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]'
            : 'mx-auto w-full max-w-3xl'
        }
      >
        {canEdit && (
          // Hidden rather than removed, so switching panes on a phone keeps what's been typed.
          // Written as "hidden, then shown once it splits", because Tailwind 4.3.3 emits no CSS
          // at all for a `@max-[…]` container query (`list-toolbar.tsx` has the detail).
          <Card className={`p-4 ${pane === 'edit' ? '' : 'hidden @expanded/workspace:flex'}`}>
            <EventForm
              layout="panel"
              currency={event.currency}
              event={event}
              organizationId={organizationId}
              onValuesChange={setValues}
            />
          </Card>
        )}
        <section
          aria-label="Preview of your event page"
          className={`min-w-0 flex-col gap-2 ${pane === 'preview' ? 'flex' : 'hidden @expanded/workspace:flex'}`}
        >
          <Paragraph size="sm" className="text-muted">
            What buyers will see. Changes show here as you type, and only go live once they&apos;re
            saved.
          </Paragraph>
          {/* Dark, like the storefront for a first-time buyer, whatever the dashboard's theme. */}
          <div className="dark overflow-hidden rounded-lg border border-border" data-theme="stage">
            <EventPage
              brand={brand}
              content={content}
              fromPrice={content.fromPrice}
              tickets={
                <EventTicketList
                  footer="Tickets can't be bought from this preview."
                  sections={content.sections}
                />
              }
            />
          </div>
        </section>
      </div>
    </div>
  );
}
