import { languageOf } from '@mela/contracts';
import { formatDateIn } from '@mela/i18n';
import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { useLocale, useTranslations } from 'use-intl';

import { contactsQuery } from '../features/account/account-query';
import { ComplaintForm } from '../features/help/complaint-form';
import { complain } from '../features/help/help-api';
import { PageScroll } from '../shared/page-frame';
import { useProblemWords } from '../shared/problem-words';
import { useCurrentSession } from '../shared/session';

/** A complaint to Mela (decision 501), from Account, signed in or out. */
export default function ComplaintsRoute() {
  const t = useTranslations('complaints');
  const router = useRouter();
  const language = languageOf(useLocale());
  const words = useProblemWords();
  const { isSignedIn, user } = useCurrentSession();
  // A proved address, never a mobile account's placeholder (decision 1034).
  const email = useQuery({ ...contactsQuery, enabled: isSignedIn }).data?.find(
    ({ kind }) => kind === 'EMAIL',
  )?.value;
  const [sent, setSent] = useState<{ reference: string; dueBy: string } | null>(null);

  return (
    <>
      <Stack.Screen options={{ title: t('title') }} />
      <PageScroll hasFields>
        <ComplaintForm
          initial={{
            category: null,
            message: '',
            name: user?.name ?? '',
            email: email ?? '',
            orderCode: '',
          }}
          onDone={() => {
            router.back();
          }}
          onSend={async (fields) => {
            const result = await complain({ ...fields, phone: '', language });

            if (!result.ok || !result.data) {
              return result.ok ? t('unreachable') : words(result);
            }

            setSent({
              reference: result.data.reference,
              dueBy: formatDateIn(result.data.dueAt, { language }),
            });

            return null;
          }}
          sent={sent}
        />
      </PageScroll>
    </>
  );
}
