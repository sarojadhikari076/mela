import {
  accountControllerRequestContact,
  accountControllerVerifyContact,
  attempt,
  familyControllerProve,
  familyControllerRequestCode,
} from '@mela/api-client';
import { familySessionSchema, type Language } from '@mela/contracts';
import { BELOW_HEADER } from '@mela/native/screen';
import { useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useLocale, useTranslations } from 'use-intl';

import { codeProblem, useCodeWords } from '../shared/code-problem';
import { ContactCodeForm, type CodeContact } from '../shared/contact-code-form';
import { familyKeys } from '../shared/family/family-api';
import { keepFamilyProof } from '../shared/family/kept-proofs';
import { api, useCurrentSession } from '../shared/session';

/** A family's page asks only for a mobile: the number the venue has, or the host trusted. */
const mobileOf = (contact: CodeContact) =>
  'phone' in contact ? contact : { phone: '', country: 'NP' as const };

/** The calls that send and spend the code: the account's own, or the family's with no account. */
function useCalls(language: Language) {
  const { isSignedIn } = useCurrentSession();

  return isSignedIn
    ? {
        send: (contact: CodeContact) =>
          attempt(() =>
            accountControllerRequestContact({
              client: api,
              body: { ...mobileOf(contact), language },
            }),
          ),
        verify: async (contact: CodeContact, code: string) => {
          const result = await attempt(() =>
            accountControllerVerifyContact({ client: api, body: { ...mobileOf(contact), code } }),
          );

          return { result, phone: null };
        },
      }
    : {
        send: (contact: CodeContact) =>
          attempt(() =>
            familyControllerRequestCode({ client: api, body: { ...mobileOf(contact), language } }),
          ),
        verify: async (contact: CodeContact, code: string) => {
          const result = await attempt(() =>
            familyControllerProve({ client: api, body: { ...mobileOf(contact), code } }),
          );
          const proof = result.ok ? keepFamilyProof(familySessionSchema.parse(result.data)) : null;

          return { result, phone: proof?.phone ?? null };
        },
      };
}

/**
 * How a family gets in (decision 922), in Mela: the mobile the venue has, then the six digits
 * texted to it. Signed in, the number joins the account, which opens its functions from then on
 * (decision 1033); signed out, the proof is kept on this phone for its seven days. Either way the
 * family's page it came from (`next`) opens, or the list.
 */
export default function FunctionGateRoute() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const language: Language = useLocale() === 'ne' ? 'ne' : 'en';
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { isSignedIn } = useCurrentSession();
  const t = useTranslations('functions');
  const calls = useCalls(language);
  const words = useCodeWords();

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <ContactCodeForm
        edges={BELOW_HEADER}
        icon="function"
        lead={isSignedIn ? t('gateAccountLead') : t('gateLead')}
        onSend={async (contact) => ({ problem: codeProblem(await calls.send(contact), words) })}
        onVerify={async (contact, typed) => {
          const { result, phone } = await calls.verify(contact, typed);

          if (result.ok) {
            await queryClient.invalidateQueries({
              queryKey: phone === null ? ['account'] : familyKeys.ofPhone(phone),
            });

            // Only a family's own page is gone on to: a link can't send the code anywhere else.
            if (next?.startsWith('/function/') === true) {
              router.replace(next as Href);
            } else {
              router.back();
            }
          }

          return { problem: codeProblem(result, words) };
        }}
        only="phone"
        phoneHint={t('gateHint')}
        sentLead={(_how, to) => t('gateSent', { phone: to })}
        title={t('gateTitle')}
      />
    </>
  );
}
