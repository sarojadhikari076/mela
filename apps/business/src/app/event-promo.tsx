import { promoCodesControllerCreate, promoCodesControllerUpdate } from '@mela/api-client';
import { toCurrencyCode, type PromoCodeList } from '@mela/contracts';
import { useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useTranslations } from 'use-intl';

import { PromoCodeForm } from '../features/event-setup/promo-code-form';
import { setupKey, ticketTypesQuery } from '../features/event-setup/setup-queries';
import { useSetupCall } from '../features/event-setup/use-setup-call';
import { eventQuery } from '../features/events/events-query';
import { useActiveOrganisation } from '../shared/organisations';
import { api } from '../shared/session';
import { SheetPage, SheetWaiting } from '../shared/sheet-page';

/** The code from the pages the list has read already: the API has no read of one alone. */
function useCachedCode(orgId: string, eventId: string, id: string | undefined) {
  const queryClient = useQueryClient();

  if (id === undefined) {
    return undefined;
  }

  return queryClient
    .getQueriesData<InfiniteData<PromoCodeList>>({
      queryKey: [...setupKey(orgId, eventId), 'promo-codes'],
    })
    .flatMap(([, data]) => data?.pages.flatMap(({ items }) => items) ?? [])
    .find((code) => code.id === id);
}

/** An event › Promo codes › a code, or a new one, as a page sheet (decision 1023). */
export default function EventPromoRoute() {
  const t = useTranslations('promotions');
  const { eventId, id } = useLocalSearchParams<{ eventId: string; id?: string }>();
  const { organisation } = useActiveOrganisation();
  const orgId = organisation?.id ?? '';
  const enabled = organisation !== null;
  const event = useQuery({ ...eventQuery(orgId, eventId), enabled });
  const tickets = useQuery({ ...ticketTypesQuery(orgId, eventId), enabled });
  const setup = useSetupCall(orgId, eventId);
  const code = useCachedCode(orgId, eventId, id);

  if (event.data === undefined || (id !== undefined && code === undefined)) {
    return <SheetWaiting />;
  }

  return (
    <SheetPage title={code ? t('drawer.editTitle', { code: code.code }) : t('drawer.addTitle')}>
      <PromoCodeForm
        code={code}
        currency={toCurrencyCode(event.data.currency)}
        onSave={(body) =>
          setup.call(
            () =>
              code
                ? promoCodesControllerUpdate({
                    client: api,
                    path: { orgId, eventId, promoCodeId: code.id },
                    headers: { 'If-Match': String(code.version) },
                    body,
                  })
                : promoCodesControllerCreate({ client: api, path: { orgId, eventId }, body }),
            { done: t('drawer.saved', { code: body.code }), closes: true },
          )
        }
        tickets={tickets.data ?? []}
        timeZone={event.data.timezone}
      />
    </SheetPage>
  );
}
