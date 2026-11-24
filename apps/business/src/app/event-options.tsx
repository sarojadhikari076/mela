import { optionGroupsControllerCreate, optionGroupsControllerRemove } from '@mela/api-client';
import { DEFAULT_CURRENCY, toCurrencyCode, type OptionGroupView } from '@mela/contracts';
import { showMenu } from '@mela/native/action-menu';
import type { RowMenu } from '@mela/native/ui/row-actions';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { OptionsScreen } from '../features/event-setup/options-screen';
import { optionGroupsQuery, ticketTypesQuery } from '../features/event-setup/setup-queries';
import { useSetupCall } from '../features/event-setup/use-setup-call';
import { eventQuery } from '../features/events/events-query';
import { useActiveOrganisation } from '../shared/organisations';
import { api } from '../shared/session';

/** An event › Options (decision 1023): the list, a preset to start from, and each one's menu. */
export default function EventOptionsRoute() {
  const t = useTranslations('options');
  const words = useTranslations('eventSetup');
  const router = useRouter();
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const { organisation } = useActiveOrganisation();
  const orgId = organisation?.id ?? '';
  const enabled = organisation !== null;
  const event = useQuery({ ...eventQuery(orgId, eventId), enabled });
  const groups = useQuery({ ...optionGroupsQuery(orgId, eventId), enabled });
  const tickets = useQuery({ ...ticketTypesQuery(orgId, eventId), enabled });
  const setup = useSetupCall(orgId, eventId);
  const path = { orgId, eventId };

  /** Edit or remove, as its tap's menu and its long press list them (decision 1082). */
  const menuOf = (group: OptionGroupView): RowMenu => ({
    title: group.name,
    cancel: words('keep'),
    actions: [
      {
        label: t('row.edit'),
        icon: 'edit',
        onPress: () => {
          router.push({ pathname: '/event-option', params: { eventId, id: group.id } });
        },
      },
      {
        label: t('row.remove'),
        icon: 'delete',
        isDestructive: true,
        onPress: () => {
          setup.remove({
            title: t('removeTitle', { name: group.name }),
            body: t('removeNone'),
            yes: t('removeOption'),
            done: t('removed'),
            request: () =>
              optionGroupsControllerRemove({ client: api, path: { ...path, groupId: group.id } }),
          });
        },
      },
    ],
  });

  return (
    <>
      <Stack.Screen options={{ title: t('title') }} />
      <OptionsScreen
        failed={groups.isError}
        groups={groups.data}
        onAdd={() => {
          router.push({ pathname: '/event-option', params: { eventId } });
        }}
        menuOf={menuOf}
        onOpen={(group) => {
          showMenu(menuOf(group));
        }}
        onPreset={(preset) => {
          const currency = toCurrencyCode(event.data?.currency ?? DEFAULT_CURRENCY);

          void setup.call(
            () =>
              optionGroupsControllerCreate({
                client: api,
                path,
                body: {
                  name: preset.name,
                  description: preset.description,
                  type: preset.type,
                  scope: preset.scope,
                  isRequired: preset.isRequired,
                  isSensitive: preset.isSensitive,
                  choices: preset.choices.map((name) => ({
                    id: null,
                    name,
                    priceChangeMinor: 0,
                    currency,
                    capacity: null,
                  })),
                },
              }),
            { done: t('drawer.added'), isLoud: true },
          );
        }}
        onRetry={() => {
          void groups.refetch();
        }}
        tickets={tickets.data ?? []}
      />
    </>
  );
}
