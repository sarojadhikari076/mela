'use client';

import { CircleExclamation, Play } from '@gravity-ui/icons';
import { buttonVariants, Heading, Paragraph } from '@heroui/react';
import { abroadControllerRead, attempt } from '@mela/api-client';
import { abroadPageSchema, type AbroadPage } from '@mela/contracts';
import { EmptyState } from '@mela/ui';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { browserApi } from '../../lib/browser-api';
import { FamilyLoading } from '../family/family-page';
import { LanguageSwitch } from '../language-switch';

import { AbroadWhen } from './abroad-when';
import { BlessingForm } from './blessing-form';
import { SagunCard } from './sagun-card';
import { useWrittenWhen } from './use-written-when';

const SECTION = 'flex flex-col gap-3 rounded-2xl border border-separator p-4';

type Loaded = { state: 'loading' } | { state: 'missing' } | { state: 'ready'; page: AbroadPage };

/** The page by its key; any refusal is "not open", the API's one 404 (decision 959). */
function useAbroadPage(key: string): Loaded {
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' });

  useEffect(() => {
    const run = { isCurrent: true };

    void attempt(() => abroadControllerRead({ client: browserApi, path: { key } })).then(
      (result) => {
        if (run.isCurrent) {
          setLoaded(
            result.ok
              ? { state: 'ready', page: abroadPageSchema.parse(result.data) }
              : { state: 'missing' },
          );
        }
      },
    );

    return () => {
      run.isCurrent = false;
    };
  }, [key]);

  return loaded;
}

type BlessingsProps = { page: AbroadPage; pageKey: string };

/** The blessings the family let through, and the form to send one. */
function Blessings({ page, pageKey }: BlessingsProps) {
  const t = useTranslations('abroad.page');
  const when = useWrittenWhen();

  return (
    <section aria-labelledby="abroad-blessings" className={SECTION}>
      <Heading className="text-lg font-semibold" id="abroad-blessings" level={2}>
        {t('bless.title')}
      </Heading>
      <Paragraph className="text-muted" size="sm">
        {t('bless.hint')}
      </Paragraph>
      {page.takesBlessings ? (
        <BlessingForm pageKey={pageKey} />
      ) : (
        <Paragraph size="sm">{t('bless.full')}</Paragraph>
      )}
      {page.blessings.length > 0 && (
        <ul className="flex flex-col divide-y divide-separator border-t border-separator">
          {page.blessings.map((blessing) => (
            <li key={`${blessing.at}-${blessing.name}`} className="flex flex-col gap-1 py-3">
              <Paragraph className="whitespace-pre-line">{blessing.message}</Paragraph>
              <Paragraph className="text-muted" size="sm">
                {blessing.name} · {when(blessing.at)}
              </Paragraph>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type ViewProps = { page: AbroadPage; pageKey: string };

function AbroadView({ page, pageKey }: ViewProps) {
  const t = useTranslations('abroad.page');
  const occasions = useTranslations('family.occasion');

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-3">
        <Heading className="text-2xl font-bold" level={1}>
          {t('title', { family: page.familyName, occasion: occasions(page.occasion) })}
        </Heading>
        <LanguageSwitch />
      </div>
      <AbroadWhen page={page} />
      {page.streamUrl ? (
        <a
          className={buttonVariants({ size: 'lg', className: 'w-full' })}
          href={page.streamUrl}
          rel="noopener noreferrer"
          target="_blank"
        >
          <Play aria-hidden />
          {t('watch')}
        </a>
      ) : (
        <Paragraph className="text-muted" size="sm">
          {t('noStream')}
        </Paragraph>
      )}
      {page.sagun && <SagunCard sagun={page.sagun} />}
      <Blessings page={page} pageKey={pageKey} />
    </div>
  );
}

/**
 * The page from abroad (doc 22, P2e; decisions 958 to 964), at `/ne/a/<key>`: for relatives who
 * can't come, the function by its family, day, venue and start in their own clock, the family's
 * stream, how to send sagun to the family, and blessings. Public to whoever has the link, and
 * showing the least: never money, guests or anyone's number.
 */
export function AbroadPageView() {
  const t = useTranslations('abroad.page');
  const { key } = useParams<{ key: string }>();
  const loaded = useAbroadPage(key);

  switch (loaded.state) {
    case 'loading':
      return <FamilyLoading />;
    case 'missing':
      return (
        <EmptyState icon={CircleExclamation} title={t('missing')}>
          {t('missingHint')}
        </EmptyState>
      );
    case 'ready':
      return <AbroadView page={loaded.page} pageKey={key} />;
  }
}
