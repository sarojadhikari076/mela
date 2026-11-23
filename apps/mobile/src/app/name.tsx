import { attempt, meControllerUpdate } from '@mela/api-client';
import { FormSheet } from '@mela/native/ui/form-sheet';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { NameForm } from '../features/account/name-form';
import { api, ME_QUERY, useCurrentSession } from '../shared/session';

/** The account's name, as a fitted sheet over Account. */
export default function NameRoute() {
  const t = useTranslations('account');
  const common = useTranslations('common');
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useCurrentSession();

  return (
    <FormSheet
      closeLabel={common('cancel')}
      onClose={() => {
        router.back();
      }}
      title={t('name')}
    >
      <NameForm
        name={user?.name ?? ''}
        onSave={async (name) => {
          const result = await attempt(() => meControllerUpdate({ client: api, body: { name } }));

          if (!result.ok) {
            return t('saveFailed');
          }

          await queryClient.invalidateQueries({ queryKey: ME_QUERY });
          router.back();

          return null;
        }}
      />
    </FormSheet>
  );
}
