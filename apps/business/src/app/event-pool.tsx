import { poolsControllerCreate, poolsControllerUpdate } from '@mela/api-client';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useTranslations } from 'use-intl';

import { PoolForm } from '../features/event-setup/pool-form';
import { poolsQuery } from '../features/event-setup/setup-queries';
import { useSetupCall } from '../features/event-setup/use-setup-call';
import { useActiveOrganisation } from '../shared/organisations';
import { api } from '../shared/session';
import { FormSheet, SheetWaiting } from '../shared/sheet-page';

/** An event › Shared capacity › a pool, or a new one, as a fitted sheet (decision 1023). */
export default function EventPoolRoute() {
  const t = useTranslations('capacity.dialog');
  const { eventId, id } = useLocalSearchParams<{ eventId: string; id?: string }>();
  const { organisation } = useActiveOrganisation();
  const orgId = organisation?.id ?? '';
  const pools = useQuery({ ...poolsQuery(orgId, eventId), enabled: organisation !== null });
  const setup = useSetupCall(orgId, eventId);
  const pool = pools.data?.find((each) => each.id === id);

  if (id !== undefined && pool === undefined) {
    return <SheetWaiting />;
  }

  return (
    <FormSheet title={pool ? t('editTitle') : t('addTitle')}>
      <PoolForm
        onSave={(body) =>
          setup.call(
            () =>
              pool
                ? poolsControllerUpdate({
                    client: api,
                    path: { orgId, eventId, poolId: pool.id },
                    headers: { 'If-Match': String(pool.version) },
                    body,
                  })
                : poolsControllerCreate({ client: api, path: { orgId, eventId }, body }),
            { done: pool ? t('saved') : t('added'), closes: true },
          )
        }
        pool={pool}
      />
    </FormSheet>
  );
}
