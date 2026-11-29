'use client';

import { Paragraph } from '@heroui/react';
import { languageOf, storefrontPath, type Occasion } from '@mela/contracts';
import { useLocale, useTranslations } from 'next-intl';

import { ShareToApps } from '../../share-to-apps';

import { useFunctionWords } from './function-words';

export type ShareLinkProps = { occasion: Occasion };

/**
 * The function's own link, sent from the host's phone at no cost (rule 6). It opens nothing by
 * itself: whoever taps it proves their own number first, and sees it only if the host added them.
 */
export function ShareLink({ occasion }: ShareLinkProps) {
  const t = useTranslations('functions.people');
  const words = useFunctionWords();
  const language = languageOf(useLocale());
  const link =
    typeof window === 'undefined'
      ? ''
      : `${window.location.origin}${storefrontPath(language, `/me/functions/${occasion.id}`)}`;

  return (
    <div className="flex flex-col gap-2 border-t border-separator pt-4">
      <Paragraph size="sm">{t('send')}</Paragraph>
      <ShareToApps text={t('shareText', { function: words.name(occasion), link })} url={link} />
    </div>
  );
}
