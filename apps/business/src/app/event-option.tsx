import { optionGroupsControllerCreate, optionGroupsControllerUpdate } from '@mela/api-client';
import { toCurrencyCode } from '@mela/contracts';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useTranslations } from 'use-intl';

import { OptionGroupForm } from '../features/event-setup/option-group-form';
import { optionGroupsQuery } from '../features/event-setup/setup-queries';
import { useSetupCall } from '../features/event-setup/use-setup-call';
import { eventQuery } from '../features/events/events-query';
import { useActiveOrganisation } from '../shared/organisations';
import { api } from '../shared/session';
import { SheetPage, SheetWaiting } from '../shared/sheet-page';

/** An event › Options › an option, or a new one, as a page sheet (decision 1023). */
export default function EventOptionRoute() {
  const t = useTranslations('options.drawer');
  const { eventId, id } = useLocalSearchParams<{ eventId: string; id?: string }>();
  const { organisation } = useActiveOrganisation();
  const orgId = organisation?.id ?? '';
  const enabled = organisation !== null;
  const event = useQuery({ ...eventQuery(orgId, eventId), enabled });
  const groups = useQuery({ ...optionGroupsQuery(orgId, eventId), enabled });
  const setup = useSetupCall(orgId, eventId);
  const group = groups.data?.find((each) => each.id === id);

  if (event.data === undefined || (id !== undefined && group === undefined)) {
    return <SheetWaiting />;
  }

  return (
    <SheetPage title={group ? t('editTitle') : t('addTitle')}>
      <OptionGroupForm
        currency={toCurrencyCode(event.data.currency)}
        group={group}
        onSave={(body) =>
          setup.call(
            () =>
              group
                ? optionGroupsControllerUpdate({
                    client: api,
                    path: { orgId, eventId, groupId: group.id },
                    headers: { 'If-Match': String(group.version) },
                    body,
                  })
                : optionGroupsControllerCreate({ client: api, path: { orgId, eventId }, body }),
            { done: group ? t('saved') : t('added'), closes: true },
          )
        }
      />
    </SheetPage>
  );
}
