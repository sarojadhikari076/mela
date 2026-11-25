import {
  accountControllerRequestContact,
  accountControllerVerifyContact,
  attempt,
  familyControllerProve,
  familyControllerRequestCode,
  occasionsControllerRequestCode,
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

/** The family's own code spent: its proof is kept on this phone, signed in or not. */
async function proveFamily(contact: CodeContact, code: string) {
  const result = await attempt(() =>
    familyControllerProve({ client: api, body: { ...mobileOf(contact), code } }),
  );
  const proof = result.ok ? keepFamilyProof(familySessionSchema.parse(result.data)) : null;

  return { result, phone: proof?.phone ?? null };
}

/**
 * The calls that send and spend the code: the account's own, or the family's with no account. A
 * function being started asks the start code, which any Nepali mobile may be texted (decision
 * 1107), as the number may be on nothing yet.
 */
function useCalls(language: Language, isStart: boolean) {
  const { isSignedIn } = useCurrentSession();

  if (isStart) {
    return {
      send: (contact: CodeContact) =>
        attempt(() =>
          occasionsControllerRequestCode({
            client: api,
            body: { ...mobileOf(contact), language },
          }),
        ),
      verify: proveFamily,
    };
  }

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
        verify: proveFamily,
      };
}

/**
 * How a family gets in (decision 922), in Mela: the mobile the venue has, then the six digits
 * texted to it. Signed in, the number joins the account, which opens its functions from then on
 * (decision 1033); signed out, the proof is kept on this phone for its seven days. Either way the
 * family's page it came from (`next`) opens, or the list. Starting a function (`purpose=start`,
 * decision 1115) asks the start code instead, keeps its proof, and goes on to the form.
 */
export default function FunctionGateRoute() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const language: Language = useLocale() === 'ne' ? 'ne' : 'en';
  const { next, purpose } = useLocalSearchParams<{ next?: string; purpose?: string }>();
  const isStart = purpose === 'start';
  const { isSignedIn } = useCurrentSession();
  const t = useTranslations('functions');
  const calls = useCalls(language, isStart);
  const words = useCodeWords();

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <ContactCodeForm
        edges={BELOW_HEADER}
        icon="function"
        lead={isStart ? t('startLead') : isSignedIn ? t('gateAccountLead') : t('gateLead')}
        onSend={async (contact) => ({ problem: codeProblem(await calls.send(contact), words) })}
        onVerify={async (contact, typed) => {
          const { result, phone } = await calls.verify(contact, typed);

          if (result.ok) {
            await queryClient.invalidateQueries({
              queryKey: phone === null ? ['account'] : familyKeys.ofPhone(phone),
            });

            // Only a family's own page, or starting a function, is gone on to: a link can't send
            // the code anywhere else.
            if (isStart) {
              router.replace('/occasion/new');
            } else if (next?.startsWith('/function/') === true) {
              router.replace(next as Href);
            } else {
              router.back();
            }
          }

          return { problem: codeProblem(result, words) };
        }}
        only="phone"
        phoneHint={isStart ? t('startHint') : t('gateHint')}
        sentLead={(_how, to) => t(isStart ? 'startSent' : 'gateSent', { phone: to })}
        title={isStart ? t('startTitle') : t('gateTitle')}
      />
    </>
  );
}
