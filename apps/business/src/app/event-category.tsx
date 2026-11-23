import {
  ticketCategoriesControllerCreate,
  ticketCategoriesControllerUpdate,
} from '@mela/api-client';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useTranslations } from 'use-intl';

import { CategoryForm } from '../features/event-setup/category-form';
import { categoriesQuery } from '../features/event-setup/setup-queries';
import { useSetupCall } from '../features/event-setup/use-setup-call';
import { useActiveOrganisation } from '../shared/organisations';
import { api } from '../shared/session';
import { FormSheet, SheetWaiting } from '../shared/sheet-page';

/** An event › Tickets › a category, or a new one, as a fitted sheet (decision 1023). */
export default function EventCategoryRoute() {
  const t = useTranslations('tickets.category');
  const { eventId, id } = useLocalSearchParams<{ eventId: string; id?: string }>();
  const { organisation } = useActiveOrganisation();
  const orgId = organisation?.id ?? '';
  const categories = useQuery({
    ...categoriesQuery(orgId, eventId),
    enabled: organisation !== null,
  });
  const setup = useSetupCall(orgId, eventId);
  const category = categories.data?.find((each) => each.id === id);

  if (id !== undefined && category === undefined) {
    return <SheetWaiting />;
  }

  return (
    <FormSheet title={category ? t('editTitle') : t('addTitle')}>
      <CategoryForm
        category={category}
        onSave={(body) =>
          setup.call(
            () =>
              category
                ? ticketCategoriesControllerUpdate({
                    client: api,
                    path: { orgId, eventId, categoryId: category.id },
                    headers: { 'If-Match': String(category.version) },
                    body,
                  })
                : ticketCategoriesControllerCreate({ client: api, path: { orgId, eventId }, body }),
            { done: category ? t('saved') : t('added'), closes: true },
          )
        }
      />
    </FormSheet>
  );
}
