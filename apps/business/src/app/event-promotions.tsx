import { promoCodesControllerRemove } from '@mela/api-client';
import type { PromoCodeView, PromoState } from '@mela/contracts';
import { showMenu } from '@mela/native/action-menu';
import { usePull } from '@mela/native/pull';
import type { RowAction } from '@mela/native/ui/row-actions';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { PromotionsScreen } from '../features/event-setup/promotions-screen';
import { promoCodesQuery } from '../features/event-setup/setup-queries';
import { useSetupCall } from '../features/event-setup/use-setup-call';
import { useActiveOrganisation } from '../shared/organisations';
import type { RowActionSet } from '../shared/row-action-set';
import { api } from '../shared/session';
import { useSettled } from '../shared/use-settled';

const SEARCH_DELAY_MS = 300;

/** An event › Promo codes (decision 1023): the codes a page at a time, and each one's menu. */
export default function EventPromotionsRoute() {
  const t = useTranslations('promotions');
  const words = useTranslations('eventSetup');
  const row = useTranslations('promotions.row');
  const router = useRouter();
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const { organisation } = useActiveOrganisation();
  const orgId = organisation?.id ?? '';
  const [search, setSearch] = useState('');
  const [state, setState] = useState<PromoState | null>(null);
  const q = useSettled(search.trim(), SEARCH_DELAY_MS);
  const codes = useInfiniteQuery({
    ...promoCodesQuery(orgId, eventId, q, state),
    enabled: organisation !== null,
    // A new search or status keeps the last answer on screen until its own arrives (1015).
    placeholderData: keepPreviousData,
  });
  const pull = usePull(codes.refetch);
  const setup = useSetupCall(orgId, eventId);

  /** Edit, and delete a code nobody has used, as on the web; a used one is paused instead. */
  const actionsOf = (code: PromoCodeView): RowActionSet => {
    const edit: RowAction = {
      label: t('edit'),
      icon: 'edit',
      tone: 'accent',
      onPress: () => {
        router.push({ pathname: '/event-promo', params: { eventId, id: code.id } });
      },
    };
    const remove: RowAction = {
      label: t('delete'),
      icon: 'delete',
      isDestructive: true,
      onPress: () => {
        setup.remove({
          title: t('deleteTitle', { code: code.code }),
          body: t('deleteBody'),
          yes: t('deleteConfirm'),
          done: t('deleted', { code: code.code }),
          request: () =>
            promoCodesControllerRemove({
              client: api,
              path: { orgId, eventId, promoCodeId: code.id },
            }),
        });
      },
    };

    return {
      menu: code.used === 0 ? [edit, remove] : [edit],
      swipes: [
        { ...edit, label: row('edit') },
        ...(code.used === 0 ? [{ ...remove, label: row('delete') }] : []),
      ],
    };
  };

  return (
    <>
      <Stack.Screen options={{ title: t('title') }} />
      <PromotionsScreen
        codes={codes.data?.pages.flatMap(({ items }) => items)}
        failed={codes.isError}
        hasMore={codes.hasNextPage}
        isRefreshing={pull.isRefreshing}
        actionsOf={actionsOf}
        onAdd={() => {
          router.push({ pathname: '/event-promo', params: { eventId } });
        }}
        onMore={() => {
          if (!codes.isFetchingNextPage) {
            void codes.fetchNextPage();
          }
        }}
        onOpen={(code) => {
          showMenu({ title: code.code, actions: actionsOf(code).menu, cancel: words('keep') });
        }}
        onRefresh={pull.onRefresh}
        onRetry={() => {
          void codes.refetch();
        }}
        onSearch={setSearch}
        onState={setState}
        search={search}
        state={state}
        total={codes.data?.pages[0]}
      />
    </>
  );
}
