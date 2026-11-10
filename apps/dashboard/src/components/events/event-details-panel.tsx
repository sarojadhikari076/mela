import { Link } from '@heroui/react';
import type { EventView } from '@mela/contracts';
import { formatDateTime } from '@mela/i18n';
import type { Route } from 'next';

import {
  EVENT_TYPE_LABELS,
  FEE_MODE_LABELS,
  REFUND_POLICY_LABELS,
} from '../../lib/labels/event-status';
import { ActionLink } from '../../shared/action-link';
import { Fact } from '../../shared/fact';
import { Panel } from '../../shared/panel';

export type EventDetailsPanelProps = {
  event: EventView;
  base: string;
  canEdit: boolean;
  isEditable: boolean;
  timeZone: string;
  /** The storefront's address, which only the server knows. */
  webUrl: string;
};

export function EventDetailsPanel({
  event,
  base,
  canEdit,
  isEditable,
  timeZone,
  webUrl,
}: EventDetailsPanelProps) {
  return (
    <Panel
      action={
        canEdit && isEditable && <ActionLink href={`${base}/settings` as Route}>Edit</ActionLink>
      }
      title="Event details"
    >
      <dl className="flex flex-col gap-3">
        <Fact label="Starts">{formatDateTime(event.startsAt, { timeZone })}</Fact>
        <Fact label="Ends">{formatDateTime(event.endsAt, { timeZone })}</Fact>
        <Fact label="Type">{EVENT_TYPE_LABELS[event.eventType]}</Fact>
        <Fact label="Venue">
          {event.venueName}
          <span className="block text-muted">
            {event.venueAddress}, {event.city}
          </span>
        </Fact>
        <Fact label="Web address">
          {event.status === 'PUBLISHED' || event.status === 'CANCELLED' ? (
            <Link
              className="break-all underline decoration-muted/50 hover:decoration-current"
              href={`${webUrl}/e/${event.slug}`}
              rel="noreferrer"
              target="_blank"
            >
              /e/{event.slug}
            </Link>
          ) : (
            <span className="break-all">/e/{event.slug}</span>
          )}
        </Fact>
        <Fact label="Age">
          {event.minimumAge === null ? 'All ages' : `${String(event.minimumAge)} and over`}
        </Fact>
        <Fact label="Refund policy">
          {event.refundPolicy === null
            ? 'Not chosen yet'
            : event.refundPolicy === 'CUSTOM'
              ? event.refundPolicyDetails
              : REFUND_POLICY_LABELS[event.refundPolicy]}
        </Fact>
        <Fact label="Mela fee">{FEE_MODE_LABELS[event.feeMode]}</Fact>
        {event.summary && <Fact label="Summary">{event.summary}</Fact>}
        {event.description && (
          <Fact label="About">
            <span className="line-clamp-6 whitespace-pre-line">{event.description}</span>
          </Fact>
        )}
      </dl>
    </Panel>
  );
}
