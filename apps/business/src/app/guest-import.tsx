import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useTranslations } from 'use-intl';

import type { GuestTicket } from '../features/guests/guest-form';
import { GuestImport } from '../features/guests/guest-import';
import { useGuestImport } from '../features/guests/use-guest-import';
import { entryTickets, eventTicketsQuery } from '../shared/event-running';
import { useActiveOrganisation } from '../shared/organisations';
import { SheetPage } from '../shared/sheet-page';

type LoadedImportProps = { organizationId: string; eventId: string; tickets: GuestTicket[] };

/** The importer, once the event's tickets are known, so the first is chosen from the start. */
function LoadedImport({ organizationId, eventId, tickets }: LoadedImportProps) {
  const importing = useGuestImport({
    organizationId,
    eventId,
    firstTicketId: tickets[0]?.id ?? '',
  });

  return <GuestImport {...importing} tickets={tickets} />;
}

/** Guests from a CSV in Files, in a page sheet over the guest list (doc 23's M5). */
export default function GuestImportRoute() {
  const t = useTranslations('guests.import');
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const { organisation } = useActiveOrganisation();
  const organizationId = organisation?.id ?? '';
  const tickets = useQuery({
    ...eventTicketsQuery(organizationId, eventId),
    enabled: organisation !== null,
  });

  return (
    <SheetPage title={t('title')}>
      {tickets.data && (
        <LoadedImport
          eventId={eventId}
          organizationId={organizationId}
          tickets={entryTickets(tickets.data)}
        />
      )}
    </SheetPage>
  );
}
