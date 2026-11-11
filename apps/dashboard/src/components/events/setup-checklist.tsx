import { Circle, CircleCheckFill } from '@gravity-ui/icons';
import { Card, Heading, Paragraph } from '@heroui/react';
import type { EventReadiness, EventReadinessCheck, EventView } from '@mela/contracts';
import type { Route } from 'next';

import { READINESS_LABELS } from '../../lib/labels/event-status';
import { ActionLink } from '../../shared/action-link';

const settingsTab = (tab: string) => (eventSlug: string) =>
  `/events/${eventSlug}/settings?tab=${tab}`;

const LINKS: Record<EventReadinessCheck, (eventSlug: string) => string> = {
  DESCRIPTION: settingsTab('details'),
  SUMMARY: settingsTab('details'),
  NOT_ENDED: settingsTab('schedule'),
  REFUND_POLICY: settingsTab('rules'),
  COVER_IMAGE: settingsTab('images'),
  SELLABLE_TICKET: (eventSlug) => `/events/${eventSlug}/tickets`,
  PAYOUTS: () => '/settings?tab=payouts',
};

export type SetupChecklistProps = {
  event: EventView;
  readiness: EventReadiness;
};

/** Follows the API's checks, so this can never disagree with what publishing will accept. */
export function SetupChecklist({ event, readiness: { checks, isReady } }: SetupChecklistProps) {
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
          {checks.map(({ check, isRequired, isDone }) => (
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
              {!isDone && (
                /*
                 * The visible word has to be part of the accessible name, or "click Open" does
                 * nothing (WCAG 2.5.3) — on a new organiser's first screen. An `aria-label`
                 * would replace it; a hidden suffix adds the step to it, as the line above does.
                 */
                <ActionLink href={LINKS[check](event.slug) as Route}>
                  Open<span className="sr-only">: {READINESS_LABELS[check]}</span>
                </ActionLink>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}
