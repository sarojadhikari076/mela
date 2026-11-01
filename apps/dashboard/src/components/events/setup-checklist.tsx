'use client';

import { Circle, CircleCheckFill } from '@gravity-ui/icons';
import { Button, Card, Heading, Paragraph } from '@heroui/react';
import type { EventReadiness, EventReadinessCheck, EventView } from '@ticketpulse/contracts';
import type { Route } from 'next';
import { useState } from 'react';

import { READINESS_LABELS } from '../../lib/event-status';
import { TextLink } from '../text-link';
import { EventEditDrawer } from './event-edit-drawer';

const LINKS: Partial<Record<EventReadinessCheck, (eventId: string) => string>> = {
  SELLABLE_TICKET: (eventId) => `/events/${eventId}/tickets`,
  COVER_IMAGE: (eventId) => `/events/${eventId}#event-images`,
  PAYOUTS: () => '/settings#payouts',
};

/** Follows the API's checks, so this can never disagree with what publishing will accept. */
export function SetupChecklist({
  organizationId,
  event,
  readiness: { checks, isReady },
}: {
  organizationId: string;
  event: EventView;
  readiness: EventReadiness;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const required = checks.filter(({ isRequired }) => isRequired);
  const done = required.filter(({ isDone }) => isDone).length;

  return (
    <section aria-label="Get ready to publish">
      <Card className="gap-4 p-4">
        <div className="flex flex-col gap-0.5">
          <Heading level={2} className="text-base font-semibold">
            Get ready to publish
          </Heading>
          <Paragraph size="sm" className="text-muted">
            {isReady
              ? 'Everything needed is done. Publish when you’re ready.'
              : `${String(done)} of ${String(required.length)} required steps done.`}
          </Paragraph>
        </div>
        <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {checks.map(({ check, isRequired, isDone }) => {
            const link = LINKS[check]?.(event.id);

            return (
              <li key={check} className="flex min-h-8 items-center gap-3">
                {isDone ? (
                  <CircleCheckFill aria-hidden className="size-4 shrink-0 text-success" />
                ) : (
                  <Circle aria-hidden className="size-4 shrink-0 text-muted" />
                )}
                <span className="flex min-w-0 grow flex-col">
                  <span className="text-sm">
                    <span className="sr-only">{isDone ? 'Done: ' : 'To do: '}</span>
                    {READINESS_LABELS[check]}
                  </span>
                  {!isRequired && <span className="text-xs text-muted">Recommended</span>}
                </span>
                {!isDone &&
                  (link ? (
                    <span className="px-3 text-sm">
                      <TextLink href={link as Route}>Open</TextLink>
                    </span>
                  ) : (
                    <Button
                      aria-label={READINESS_LABELS[check]}
                      size="sm"
                      variant="ghost"
                      onPress={() => {
                        setIsEditing(true);
                      }}
                    >
                      Edit
                    </Button>
                  ))}
              </li>
            );
          })}
        </ul>
      </Card>
      {isEditing && (
        <EventEditDrawer
          event={event}
          organizationId={organizationId}
          onClose={() => {
            setIsEditing(false);
          }}
        />
      )}
    </section>
  );
}
