import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { useTranslations } from 'use-intl';

import { signInCalls } from '../features/auth/sign-in';
import { TwoStepCodeForm } from '../features/security/two-step-code-form';
import { auth } from '../shared/session';
import { FormSheet } from '../shared/sheet-page';
import { settleTwoStep } from '../shared/two-step-demand';
import { useAuthMessages } from '../shared/use-auth-messages';

/**
 * The authenticator app's code for this session (ADR 0015), asked when a code made the session and
 * its role does protected work: right after signing in, or where the API refused with
 * `TWO_STEP_NEEDED`. Passing it stamps the session, so what was refused is asked again.
 */
export default function VerifyTwoStepRoute() {
  const t = useTranslations('security.verify');
  const router = useRouter();
  const queryClient = useQueryClient();
  const messages = useAuthMessages();
  const calls = useMemo(() => signInCalls(auth, messages), [messages]);

  // However it closes, the app has asked: a later refusal asks again.
  useEffect(() => settleTwoStep, []);

  return (
    <FormSheet title={t('title')}>
      <TwoStepCodeForm
        onVerify={async (code) => {
          const { problem } = await calls.verifyTwoStep(code);

          if (problem === null) {
            await queryClient.invalidateQueries();
            router.back();
          }

          return problem;
        }}
      />
    </FormSheet>
  );
}
