'use client';

import { attempt, occasionsControllerStart } from '@mela/api-client';
import { occasionSchema } from '@mela/contracts';
import { useTranslations } from 'next-intl';

import { useRouter } from '../../../i18n/navigation';
import { browserApi } from '../../../lib/browser-api';
import { Panel } from '../ui/panel';
import { useProblem } from '../use-problem';

import { FunctionForm, type FunctionDetails } from './function-form';

/**
 * Starting a function from `/me`: its details, then its console. The API makes the account's
 * mobile its host, and the kind's ceremonies come with it (decision 1107).
 */
export function StartFunction() {
  const t = useTranslations('functions');
  const router = useRouter();
  const sayProblem = useProblem();

  const start = async (details: FunctionDetails): Promise<string | null> => {
    const result = await attempt(() =>
      occasionsControllerStart({ client: browserApi, body: details }),
    );

    if (!result.ok) {
      return sayProblem(result);
    }

    router.push(`/me/functions/${occasionSchema.parse(result.data).id}`);

    return null;
  };

  return (
    <Panel className="max-w-3xl" title={t('form.details')}>
      <FunctionForm submitLabel={t('form.submit')} onSubmit={start} />
    </Panel>
  );
}
