'use client';

import { ArrowLeft } from '@gravity-ui/icons';
import { attempt, occasionsControllerStart } from '@mela/api-client';
import { occasionSchema } from '@mela/contracts';
import { PageTitle } from '@mela/ui';
import { useTranslations } from 'next-intl';

import { Link, useRouter } from '../../i18n/navigation';
import { browserApi } from '../../lib/browser-api';
import { useProblemText } from '../../lib/use-problem-text';
import { familyHeaders } from '../family/family-session';
import { useFamilyData, type FamilyLoaded } from '../family/use-family-data';

import { FunctionForm, type FunctionDetails } from './function-form';
import { FunctionsGate, FunctionsLoading } from './functions-page';

const ready = (): Promise<FamilyLoaded<null>> => Promise.resolve({ state: 'ready', data: null });

/**
 * `/ne/functions/new`: the number's proof if this phone has none, then the function's details;
 * the API makes the caller its host, and the kind's ceremonies come with it.
 */
export function StartFunctionPage() {
  const t = useTranslations('functions');
  const router = useRouter();
  const problemText = useProblemText();
  const { token, loaded, proved, signOut } = useFamilyData(ready);

  const start = async (details: FunctionDetails): Promise<string | null> => {
    const result = await attempt(
      () =>
        occasionsControllerStart({
          client: browserApi,
          headers: familyHeaders(token ?? ''),
          body: details,
        }),
      t('missing'),
    );

    if (result.ok) {
      router.push(`/functions/${occasionSchema.parse(result.data).id}`);

      return null;
    }

    // A proof that has run out goes, and the gate asks for the number again.
    if (result.status === 401) {
      signOut();
    }

    return problemText(result);
  };

  if (loaded.state === 'loading') {
    return <FunctionsLoading />;
  }

  if (loaded.state === 'gate') {
    return <FunctionsGate title={t('gate.startTitle')} onProved={proved} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link className="flex items-center gap-1.5 text-sm" href="/functions">
          <ArrowLeft aria-hidden />
          {t('back')}
        </Link>
        <PageTitle density="public">{t('start')}</PageTitle>
      </div>
      <section className="rounded-2xl border border-separator bg-surface p-5 text-surface-foreground sm:p-7">
        <FunctionForm submitLabel={t('form.submit')} onSubmit={start} />
      </section>
    </div>
  );
}
