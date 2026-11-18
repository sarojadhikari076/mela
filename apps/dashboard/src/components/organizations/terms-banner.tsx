'use client';

import { FileText } from '@gravity-ui/icons';
import { Button, Link, Paragraph } from '@heroui/react';
import { attempt, organizationsControllerAcceptTerms } from '@mela/api-client';
import { Problem } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';

export type TermsBannerProps = { organizationId: string; termsUrl: string };

/**
 * Asks an owner or admin once to accept organiser terms that changed after the organisation was
 * made (decision 762). Accepting is recorded in the activity log.
 */
export function TermsBanner({ organizationId, termsUrl }: TermsBannerProps) {
  const t = useTranslations('termsBanner');
  const sayProblem = useProblem();
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function accept() {
    setIsPending(true);
    setProblem(null);

    const result = await attempt(() =>
      organizationsControllerAcceptTerms({ client: browserApi, path: { orgId: organizationId } }),
    );

    setIsPending(false);

    if (!result.ok) {
      setProblem(sayProblem(result));
      return;
    }

    router.refresh();
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-separator bg-surface px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2" role="status">
        <FileText aria-hidden className="size-4 shrink-0 text-muted" />
        <Paragraph size="sm" className="min-w-0 flex-1">
          {t('body')}{' '}
          <Link className="text-sm" href={termsUrl} rel="noopener" target="_blank">
            {t('read')}
          </Link>
        </Paragraph>
        <Button isPending={isPending} size="sm" onPress={() => void accept()}>
          {t('accept')}
        </Button>
      </div>
      {problem && <Problem message={problem} />}
    </div>
  );
}
