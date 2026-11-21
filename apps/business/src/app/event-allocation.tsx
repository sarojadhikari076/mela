import { boxOfficeControllerSetAllocations } from '@mela/api-client';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useTranslations } from 'use-intl';

import { AllocationForm } from '../features/box-office/allocation-form';
import { allocationsQuery } from '../features/box-office/allocations-query';
import { allocationTickets, bySeller } from '../features/box-office/holdings';
import { eventStaffQuery, eventTicketsQuery } from '../shared/event-running';
import { useActiveOrganisation } from '../shared/organisations';
import { useRunningChange } from '../shared/running-change';
import { api } from '../shared/session';
import { SheetPage } from '../shared/sheet-page';

/** Tickets set aside for a seller, or changed, in a page sheet over the event's box office. */
export default function EventAllocationRoute() {
  const t = useTranslations('allocations.form');
  const { eventId, userId } = useLocalSearchParams<{ eventId: string; userId?: string }>();
  const { organisation } = useActiveOrganisation();
  const organizationId = organisation?.id ?? '';
  const enabled = organisation !== null;
  const allocations = useQuery({ ...allocationsQuery(organizationId, eventId), enabled });
  const staff = useQuery({ ...eventStaffQuery(organizationId, eventId), enabled });
  const tickets = useQuery({ ...eventTicketsQuery(organizationId, eventId), enabled });
  const change = useRunningChange(organizationId, eventId);
  const holding = bySeller(allocations.data ?? []).find((seller) => seller.userId === userId);
  const seller = holding ? { userId: holding.userId, name: holding.name } : null;

  return (
    <SheetPage title={seller ? t('changeTitle', { name: seller.name }) : t('addTitle')}>
      {allocations.data && staff.data && tickets.data && (userId === undefined || seller) && (
        <AllocationForm
          allocations={allocations.data}
          candidates={staff.data.candidates}
          onSave={(body) =>
            change.send(
              () =>
                boxOfficeControllerSetAllocations({
                  client: api,
                  path: { orgId: organizationId, eventId },
                  body,
                }),
              t('saved'),
            )
          }
          seller={seller}
          tickets={allocationTickets(tickets.data)}
        />
      )}
    </SheetPage>
  );
}
