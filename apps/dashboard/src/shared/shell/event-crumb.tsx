'use client';

import { ArrowRight, ChevronDown } from '@gravity-ui/icons';
import {
  buttonVariants,
  Paragraph,
  SheetBody,
  SheetFooter,
  SheetHeader,
  SheetHeading,
  TooltipContent,
  TooltipRoot,
} from '@heroui/react';
import { EventDateText, SheetPanel, StatusChip } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useRef, useState, type PointerEvent } from 'react';
import { Focusable } from 'react-aria-components';

import type { EventCard } from '../../lib/event-card';
import { AppLink } from '../app-link';
import { EventArtwork } from '../event-artwork';

type EventCardBodyProps = {
  card: EventCard;
  /** The sheet names the event in its own heading; the card says it here. */
  hasHeading: boolean;
};

/** The event's state, date and place, and its few facts: one body for the card and the sheet. */
function EventCardBody({ card, hasHeading }: EventCardBodyProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className={`flex min-w-0 gap-3 ${hasHeading ? 'items-center' : 'items-start'}`}>
        <EventArtwork
          className="size-12 shrink-0 rounded-lg p-0 [&>span]:hidden"
          id={card.id}
          imageUrl={card.coverImageUrl}
          name={card.name}
        />
        <div className="flex min-w-0 flex-col gap-1.5">
          {/* The sheet's own heading names the event; the card has none, so it says it here. */}
          {!hasHeading && <span className="line-clamp-2 font-semibold">{card.name}</span>}
          <span className="flex flex-wrap gap-1.5">
            {card.chips.map(({ label, tone }) => (
              <StatusChip key={label} tone={tone}>
                {label}
              </StatusChip>
            ))}
          </span>
        </div>
      </div>
      <Paragraph size="sm" className="text-muted">
        <EventDateText date={card.when} /> · {card.place}
      </Paragraph>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 border-t border-separator pt-3 text-sm">
        {card.facts.map(({ label, value }) => (
          <div key={label} className="contents">
            <dt className="text-muted">{label}</dt>
            <dd className="text-end font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export type EventCrumbProps = { card: EventCard };

/**
 * The event's crumb on its pages (decision 892), which stand for the header only the overview
 * has. With a pointer it is the link to the overview, and hovering or focusing it shows who the
 * event is. On touch, and on a phone where it is the whole trail, a press opens the same facts in
 * a sheet, with the overview a button away.
 */
export function EventCrumb({ card }: EventCrumbProps) {
  const t = useTranslations('eventDetail');
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const pointer = useRef<string>('mouse');
  const open = () => {
    setIsSheetOpen(true);
  };

  return (
    <>
      <span className="hidden min-w-0 md:flex">
        <TooltipRoot closeDelay={200} delay={400}>
          <Focusable>
            <AppLink
              className="breadcrumbs__link min-w-0 truncate rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-focus"
              href={card.href}
              onClick={(event) => {
                // A finger has no hover to show the card, so the press shows it instead.
                if (pointer.current === 'touch') {
                  event.preventDefault();
                  open();
                }
              }}
              onPointerDown={(event: PointerEvent) => {
                pointer.current = event.pointerType;
              }}
            >
              {card.name}
            </AppLink>
          </Focusable>
          <TooltipContent
            className="w-80 max-w-[calc(100vw-2rem)] p-4 text-sm break-normal"
            placement="bottom start"
          >
            <EventCardBody card={card} hasHeading={false} />
            <AppLink
              className="mt-3 flex items-center gap-1 text-sm font-medium text-link no-underline hover:underline"
              href={card.href}
            >
              {t('openOverview')}
              <ArrowRight aria-hidden className="size-3.5" />
            </AppLink>
          </TooltipContent>
        </TooltipRoot>
      </span>
      {/* A phone's trail is this alone: the event, to see it and reach its overview. */}
      <button
        aria-haspopup="dialog"
        className="flex min-h-9 min-w-0 items-center gap-1.5 rounded-md px-1 text-sm font-medium outline-none hover:bg-default focus-visible:ring-2 focus-visible:ring-focus md:hidden"
        type="button"
        onClick={open}
      >
        <EventArtwork
          className="size-5 shrink-0 rounded-sm p-0 [&>span]:hidden"
          id={card.id}
          imageUrl={card.coverImageUrl}
          name={card.name}
        />
        <span className="min-w-0 truncate">{card.name}</span>
        <ChevronDown aria-hidden className="size-3.5 shrink-0 text-muted" />
      </button>
      {isSheetOpen && (
        <SheetPanel
          label={card.name}
          width="sm"
          onClose={() => {
            setIsSheetOpen(false);
          }}
        >
          <SheetHeader>
            <SheetHeading>{card.name}</SheetHeading>
          </SheetHeader>
          <SheetBody>
            <EventCardBody card={card} hasHeading />
          </SheetBody>
          <SheetFooter>
            <AppLink
              className={buttonVariants({ fullWidth: true })}
              href={card.href}
              onClick={() => {
                setIsSheetOpen(false);
              }}
            >
              {t('openOverview')}
              <ArrowRight aria-hidden />
            </AppLink>
          </SheetFooter>
        </SheetPanel>
      )}
    </>
  );
}
