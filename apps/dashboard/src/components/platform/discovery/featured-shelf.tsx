'use client';

import { ArrowDown, ArrowUp, FloppyDisk, Plus, TrashBin } from '@gravity-ui/icons';
import { Button, ButtonGroup, Paragraph, toast } from '@heroui/react';
import { attempt, platformDiscoveryControllerSetFeatured } from '@mela/api-client';
import { FEATURED_LIMIT, type DiscoveryEvent } from '@mela/contracts';
import { formatLongDate, HOME_TIME_ZONE } from '@mela/i18n';
import { PendingButton, Problem } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { browserApi } from '../../../lib/browser/browser-api';
import { useProblem } from '../../../lib/browser/use-problem';

export type FeaturedShelfProps = {
  featured: DiscoveryEvent[];
  listed: DiscoveryEvent[];
  canEdit: boolean;
};

type RowArgs = { event: DiscoveryEvent };

function EventLine({ event }: RowArgs) {
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <span className="truncate font-medium">{event.name}</span>
      <span className="truncate text-sm text-muted">
        {formatLongDate(event.startsAt, { timeZone: HOME_TIME_ZONE })} · {event.organiserName}
        {event.cityName && ` · ${event.cityName}`}
      </span>
    </div>
  );
}

type OffShelfProps = {
  events: DiscoveryEvent[];
  canAdd: boolean;
  onFeature: (event: DiscoveryEvent) => void;
};

/** Listed events still to come that aren't on the shelf, each a button away from it. */
function OffShelf({ events: offShelf, canAdd, onFeature }: OffShelfProps) {
  return (
    <div className="flex flex-col gap-2">
      <Paragraph className="font-medium">Listed and still to come</Paragraph>
      {offShelf.length === 0 ? (
        <Paragraph className="text-muted">Every listed event is on the shelf.</Paragraph>
      ) : (
        <ul
          aria-label="Listed and still to come"
          className="flex flex-col divide-y divide-separator rounded-lg border border-separator"
        >
          {offShelf.map((event) => (
            <li key={event.id} className="flex items-center gap-2 px-3 py-2">
              <EventLine event={event} />
              <Button
                isDisabled={!canAdd}
                size="sm"
                variant="secondary"
                onPress={() => {
                  onFeature(event);
                }}
              >
                <Plus aria-hidden />
                Feature
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Saves the whole shelf at once, so two people can't interleave half an order each. */
function useSaveShelf() {
  const router = useRouter();
  const sayProblem = useProblem();
  const [isSaving, setIsSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function save(eventIds: string[]) {
    setIsSaving(true);
    setProblem(null);

    const result = await attempt(() =>
      platformDiscoveryControllerSetFeatured({ client: browserApi, body: { eventIds } }),
    );

    setIsSaving(false);

    if (!result.ok) {
      setProblem(sayProblem(result));
      return;
    }

    toast.success('Featured events saved');
    router.refresh();
  }

  return { save, isSaving, problem };
}

/**
 * The home page's Featured shelf (decision 528): staff put listed events on it in order, and the
 * whole order is saved at once (decision 533). While it is empty the storefront shows the soonest.
 */
export function FeaturedShelf({ featured, listed, canEdit }: FeaturedShelfProps) {
  const [shelf, setShelf] = useState(featured);
  const onShelf = new Set(shelf.map(({ id }) => id));
  const offShelf = [...featured, ...listed].filter(({ id }) => !onShelf.has(id));
  const move = (from: number, to: number) => {
    const next = [...shelf];
    const [moved] = next.splice(from, 1);

    if (moved) {
      next.splice(to, 0, moved);
      setShelf(next);
    }
  };

  const { save, isSaving, problem } = useSaveShelf();

  return (
    <div className="flex flex-col gap-6">
      {problem && <Problem message={problem} />}
      {shelf.length === 0 ? (
        <Paragraph className="text-muted">
          Nothing is featured, so the home page shows the soonest listed events.
        </Paragraph>
      ) : (
        <ol
          aria-label="Featured, in order"
          className="flex flex-col divide-y divide-separator rounded-lg border border-separator"
        >
          {shelf.map((event, index) => (
            <li key={event.id} className="flex items-center gap-2 px-3 py-2">
              <span className="w-6 text-sm text-muted tabular-nums">{index + 1}</span>
              <EventLine event={event} />
              {/* One control for the row: up, down, off the shelf. */}
              <ButtonGroup isDisabled={!canEdit} size="sm" variant="tertiary">
                <Button
                  isIconOnly
                  aria-label={`Move ${event.name} up`}
                  isDisabled={!canEdit || index === 0}
                  onPress={() => {
                    move(index, index - 1);
                  }}
                >
                  <ArrowUp aria-hidden />
                </Button>
                <Button
                  isIconOnly
                  aria-label={`Move ${event.name} down`}
                  isDisabled={!canEdit || index === shelf.length - 1}
                  onPress={() => {
                    move(index, index + 1);
                  }}
                >
                  <ButtonGroup.Separator />
                  <ArrowDown aria-hidden />
                </Button>
                <Button
                  isIconOnly
                  aria-label={`Take ${event.name} off the shelf`}
                  onPress={() => {
                    setShelf(shelf.filter(({ id }) => id !== event.id));
                  }}
                >
                  <ButtonGroup.Separator />
                  <TrashBin aria-hidden />
                </Button>
              </ButtonGroup>
            </li>
          ))}
        </ol>
      )}
      {canEdit && (
        <PendingButton
          className="self-start"
          icon={FloppyDisk}
          isPending={isSaving}
          onPress={() => void save(shelf.map(({ id }) => id))}
        >
          Save the shelf
        </PendingButton>
      )}
      <OffShelf
        canAdd={canEdit && shelf.length < FEATURED_LIMIT}
        events={offShelf}
        onFeature={(event) => {
          setShelf([...shelf, event]);
        }}
      />
    </div>
  );
}
