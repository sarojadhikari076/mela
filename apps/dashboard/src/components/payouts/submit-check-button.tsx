'use client';

import { PaperPlane } from '@gravity-ui/icons';
import { toast } from '@heroui/react';
import { attempt, organizerCheckControllerSubmit } from '@mela/api-client';
import { PendingButton, Problem } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';

export type SubmitCheckButtonProps = { organizationId: string; isReady: boolean };

/** Sends the check to Mela's staff. The API refuses one with anything missing, as this does. */
export function SubmitCheckButton({ organizationId, isReady }: SubmitCheckButtonProps) {
  const t = useTranslations('payoutCheck');
  const sayProblem = useProblem();
  const router = useRouter();
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setIsSending(true);
    setError(null);

    const result = await attempt(() =>
      organizerCheckControllerSubmit({ client: browserApi, path: { orgId: organizationId } }),
    );

    setIsSending(false);

    if (!result.ok) {
      setError(sayProblem(result));
      return;
    }

    toast.success(t('sent'));
    router.refresh();
  }

  return (
    <div className="flex flex-col items-start gap-2">
      {error && <Problem message={error} />}
      <PendingButton
        icon={PaperPlane}
        isDisabled={!isReady}
        isPending={isSending}
        onPress={() => void send()}
      >
        {t('send')}
      </PendingButton>
    </div>
  );
}
