import type { EventReadiness, EventView } from '@mela/contracts';

/**
 * The event a page is about, as its actions need it. An event's layout hands it to the shell, so
 * the sidebar's event menu, the overview's header and the one set of dialogs all read the same
 * event (decision 891).
 */
export type EventSubject = {
  organizationId: string;
  event: EventView;
  readiness: EventReadiness;
  canEdit: boolean;
  /** The event's page on the storefront. */
  publicUrl: string;
};
