import {
  accountControllerRequestContact,
  accountControllerVerifyContact,
  attempt,
} from '@mela/api-client';
import type { Language } from '@mela/contracts';
import { BELOW_HEADER } from '@mela/native/screen';
import { useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useLocale, useTranslations } from 'use-intl';

import { codeProblem, useCodeWords } from '../shared/code-problem';
import { ContactCodeForm, type CodeContact } from '../shared/contact-code-form';
import { familyKeys } from '../shared/family/family-api';
import { FunctionNotOpen } from '../shared/family/with-function';
import { api, useCurrentSession } from '../shared/session';

/** A function asks only for a mobile: the number the venue has, or the host trusted. */
const mobileOf = (contact: CodeContact) =>
  'phone' in contact ? contact : { phone: '', country: 'NP' as const };

/**
 * Adding a mobile to the account (decisions 1033, 1127), the way into a function it isn't on yet:
 * the mobile the venue or the family has, then the six digits texted to it. The account reaches
 * the number's functions from then on, and a mobile proved again is fresh for the sagun book for a
 * day (decision 955). The function's page it came from (`next`) opens, or the page under it. An
 * account with no mobile starting a function (`purpose=start`) proves its first, then goes on to
 * the form; any Nepali mobile may be texted this code (decision 1125).
 */
export default function FunctionGateRoute() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const language: Language = useLocale() === 'ne' ? 'ne' : 'en';
  const { next, purpose } = useLocalSearchParams<{ next?: string; purpose?: string }>();
  const { isRestoring, isSignedIn } = useCurrentSession();
  const isStart = purpose === 'start';
  const t = useTranslations('functions');
  const words = useCodeWords();

  if (!isRestoring && !isSignedIn) {
    return <FunctionNotOpen access="signedOut" retryTo="/function-gate" />;
  }

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <ContactCodeForm
        edges={BELOW_HEADER}
        icon="function"
        lead={isStart ? t('startLead') : t('gateAccountLead')}
        onSend={async (contact) => ({
          problem: codeProblem(
            await attempt(() =>
              accountControllerRequestContact({
                client: api,
                body: { ...mobileOf(contact), language },
              }),
            ),
            words,
          ),
        })}
        onVerify={async (contact, code) => {
          const result = await attempt(() =>
            accountControllerVerifyContact({ client: api, body: { ...mobileOf(contact), code } }),
          );

          if (result.ok) {
            await Promise.all([
              queryClient.invalidateQueries({ queryKey: ['account'] }),
              queryClient.invalidateQueries({ queryKey: familyKeys.all }),
            ]);

            // Only a function's own page, or starting one, is gone on to: a link can't send the
            // code anywhere else.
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
