import {
  accountControllerRequestContact,
  accountControllerVerifyContact,
  attempt,
} from '@mela/api-client';
import { BELOW_HEADER } from '@mela/native/screen';
import { useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useToast } from 'heroui-native';
import { useLocale, useTranslations } from 'use-intl';

import { codeProblem } from '../shared/code-problem';
import { ContactCodeForm } from '../shared/contact-code-form';
import { api } from '../shared/session';

/**
 * Proving another email or mobile for the account (decision 1033): its orders, and a mobile's
 * family pages, join the account. Done, the account's tickets and contacts are read again.
 */
export default function AddContactRoute() {
  const router = useRouter();
  const language = useLocale();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const t = useTranslations('addContact');
  const code = useTranslations('code');
  const signIn = useTranslations('signIn');
  const words = {
    wrongCode: code('wrongCode'),
    tooFast: code('tooFast'),
    unreachable: code('unreachable'),
    notTextable: signIn('notTextable'),
  };

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <ContactCodeForm
        edges={BELOW_HEADER}
        icon="addPerson"
        lead={t('lead')}
        onSend={async (contact) => ({
          problem: codeProblem(
            await attempt(() =>
              accountControllerRequestContact({ client: api, body: { ...contact, language } }),
            ),
            words,
          ),
        })}
        onVerify={async (contact, typed) => {
          const result = await attempt(() =>
            accountControllerVerifyContact({ client: api, body: { ...contact, code: typed } }),
          );

          if (result.ok) {
            await queryClient.invalidateQueries({ queryKey: ['account'] });
            toast.show({ variant: 'success', label: t('added') });
            router.back();
          }

          return { problem: codeProblem(result, words) };
        }}
        sentLead={(how, to) =>
          how === 'email' ? t('sentEmail', { email: to }) : t('sentPhone', { phone: to })
        }
        title={t('title')}
      />
    </>
  );
}
