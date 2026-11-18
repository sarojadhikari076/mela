'use client';

import { ArrowShapeTurnUpRight, Check, Link as LinkIcon } from '@gravity-ui/icons';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';

import { sharedUrl, shareLinks } from '../../lib/share';

import { useCopy } from './copy-button';

const MENU_ID = 'share-menu';

const ITEM =
  'flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm text-foreground transition-colors hover:bg-default focus-visible:outline-2 focus-visible:outline-focus';

export type ShareButtonProps = { eventName: string };

/**
 * Share, beside Add to calendar (decision 792): the phone's own share sheet where there is one,
 * which is nearly every phone, and otherwise a short menu of the apps Nepali buyers use. The menu
 * is the browser's own popover, as the header's are, so it costs no overlay library (decision 586).
 */
export function ShareButton({ eventName }: ShareButtonProps) {
  const t = useTranslations('event.share');
  const menu = useRef<HTMLDivElement>(null);
  const { copied, copy } = useCopy();
  // Read from the window when pressed, so the server and the first render agree.
  const [url, setUrl] = useState('');
  const links = shareLinks(t('text', { event: eventName, url }), url);

  function share() {
    const address = sharedUrl(window.location.href);
    const data = { title: eventName, url: address };

    if (typeof navigator.share === 'function' && navigator.canShare(data)) {
      // A buyer closing the sheet rejects the promise, which is no error of ours.
      navigator.share(data).catch(() => undefined);
    } else {
      setUrl(address);
      menu.current?.togglePopover();
    }
  }

  return (
    <>
      <button
        aria-controls={MENU_ID}
        className="inline-flex min-h-11 items-center gap-1.5 text-sm text-link [anchor-name:--share-menu]"
        type="button"
        onClick={share}
      >
        <ArrowShapeTurnUpRight aria-hidden />
        {t('label')}
      </button>
      <div
        ref={menu}
        aria-label={t('label')}
        className="site-popover share-menu w-60 rounded-2xl p-1.5"
        id={MENU_ID}
        popover="auto"
      >
        <ul className="flex flex-col">
          <li>
            <button className={ITEM} type="button" onClick={() => void copy(url)}>
              {copied ? <Check aria-hidden /> : <LinkIcon aria-hidden />}
              <span aria-live="polite">{copied ? t('copied') : t('copyLink')}</span>
            </button>
          </li>
          <li>
            <a className={ITEM} href={links.whatsapp} rel="noreferrer" target="_blank">
              WhatsApp
            </a>
          </li>
          {/* Viber opens only where its app is, which is a phone. */}
          <li className="hidden pointer-coarse:block">
            <a className={ITEM} href={links.viber}>
              Viber
            </a>
          </li>
          <li>
            <a className={ITEM} href={links.facebook} rel="noreferrer" target="_blank">
              Facebook
            </a>
          </li>
        </ul>
      </div>
    </>
  );
}
