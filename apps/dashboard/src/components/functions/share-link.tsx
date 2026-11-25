'use client';

import { Copy, PaperPlane } from '@gravity-ui/icons';
import { Button, buttonVariants, Paragraph } from '@heroui/react';
import type { Occasion } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { useFunctionWords } from './function-words';

export type ShareLinkProps = { occasion: Occasion };

/**
 * The function's own link, sent from the host's phone at no cost (rule 6). It opens nothing by
 * itself: whoever taps it proves their own number first, and sees it only if the host added them.
 */
export function ShareLink({ occasion }: ShareLinkProps) {
  const t = useTranslations('functions.people');
  const words = useFunctionWords();
  const [isCopied, setCopied] = useState(false);
  const link =
    typeof window === 'undefined' ? '' : `${window.location.origin}/mine/functions/${occasion.id}`;
  const message = encodeURIComponent(t('shareText', { function: words.name(occasion), link }));
  const linkClass = buttonVariants({ size: 'sm', variant: 'secondary' });

  return (
    <div className="flex flex-col gap-2 border-t border-separator pt-4">
      <Paragraph size="sm">{t('send')}</Paragraph>
      <div className="flex flex-wrap gap-2">
        <a
          className={linkClass}
          href={`https://wa.me/?text=${message}`}
          rel="noreferrer"
          target="_blank"
        >
          <PaperPlane aria-hidden />
          {t('whatsapp')}
        </a>
        <a className={linkClass} href={`viber://forward?text=${message}`} rel="noreferrer">
          <PaperPlane aria-hidden />
          {t('viber')}
        </a>
        <Button
          size="sm"
          variant="secondary"
          onPress={() => {
            void navigator.clipboard.writeText(link).then(
              () => {
                setCopied(true);
              },
              () => undefined,
            );
          }}
        >
          <Copy aria-hidden />
          {isCopied ? t('copied') : t('copy')}
        </Button>
      </div>
    </div>
  );
}
