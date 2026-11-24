import { attempt, giftsControllerGive } from '@mela/api-client';
import { dateInNepal } from '@mela/i18n';
import { useToast } from '@mela/native/toast';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { BsDateField } from '../../../features/gifts/bs-date-field';
import { GiftForm } from '../../../features/gifts/gift-form';
import { familyHeaders, familyKeys } from '../../../shared/family/family-api';
import { FunctionSheet, type FunctionPageProps } from '../../../shared/family/with-function';
import { useProblemWords } from '../../../shared/problem-words';
import { api } from '../../../shared/session';

function Give({ proof, bookingId }: FunctionPageProps) {
  const t = useTranslations('gifts.given');
  const form = useTranslations('gifts.form');
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const problemWords = useProblemWords();
  const [givenOn, setGivenOn] = useState(() => dateInNepal(new Date()));

  return (
    <GiftForm
      giverLabel={form('household')}
      onSubmit={async ({ giver, method, amountMinor, note }) => {
        const body = { household: giver, method, amountMinor, note, givenOn };
        const result = await attempt(() =>
          giftsControllerGive({
            client: api,
            path: { bookingId },
            headers: familyHeaders(proof.token),
            body,
          }),
        );

        if (!result.ok) {
          toast.show({ variant: 'danger', label: problemWords(result) });
          return;
        }

        await queryClient.invalidateQueries({
          queryKey: familyKeys.ledger(proof.phone, bookingId),
        });
        router.back();
      }}
      submitLabel={t('save')}
    >
      <BsDateField label={t('when')} onChange={setGivenOn} value={givenOn} />
    </GiftForm>
  );
}

/** Noting a gift the family gave: when, to which household, and what (decision 956). */
export default function GiveRoute() {
  const t = useTranslations('gifts.given');

  return <FunctionSheet title={t('add')}>{(args) => <Give {...args} />}</FunctionSheet>;
}
