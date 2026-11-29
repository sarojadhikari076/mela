'use client';

import { Check, Link as LinkIcon } from '@gravity-ui/icons';
import { buttonVariants } from '@heroui/react';
import { useTranslations } from 'next-intl';

import { shareLinks } from '../lib/share';

import { useCopy } from './event/copy-button';

const APP = buttonVariants({ size: 'sm', variant: 'secondary' });
/** Viber and Messenger open only as apps, so only a phone (a coarse pointer) is offered them. */
const ON_A_PHONE = `${APP} hidden pointer-coarse:inline-flex`;

export type ShareToAppsProps = {
  /** The link itself, copied as it is. */
  url: string;
  /** The message sent with it, which already holds the link, as WhatsApp and Viber take one. */
  text: string;
  /** A link anyone may see, which may go to a public post; a private one stays in chats. */
  isPublic?: boolean;
};

/**
 * Where a link goes from the person's own apps, which send it at no cost (rule 6, decisions 449
 * and 792): WhatsApp, Viber and Messenger, Facebook for a public link, and copying it. Mela sends
 * nothing itself. Brand names are the same in both languages.
 */
export function ShareToApps({ url, text, isPublic = false }: ShareToAppsProps) {
  const t = useTranslations('share');
  const { copied, copy } = useCopy();
  const links = shareLinks(text, url);

  return (
    <div className="flex flex-wrap gap-2">
      <a className={APP} href={links.whatsapp} rel="noreferrer" target="_blank">
        WhatsApp
      </a>
      <a className={ON_A_PHONE} href={links.viber}>
        Viber
      </a>
      <a className={ON_A_PHONE} href={links.messenger}>
        Messenger
      </a>
      {isPublic && (
        <a className={APP} href={links.facebook} rel="noreferrer" target="_blank">
          Facebook
        </a>
      )}
      <button className={APP} type="button" onClick={() => void copy(url)}>
        {copied ? <Check aria-hidden /> : <LinkIcon aria-hidden />}
        <span aria-live="polite">{copied ? t('copied') : t('copy')}</span>
      </button>
    </div>
  );
}
