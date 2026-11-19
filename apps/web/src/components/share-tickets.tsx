'use client';

import { ArrowShapeTurnUpRight, Check, Link as LinkIcon } from '@gravity-ui/icons';
import { buttonVariants } from '@heroui/react';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';

import { shareLinks } from '../lib/share';

import { useCopy } from './event/copy-button';

const MENU_ID = 'share-tickets-menu';

const ITEM =
  'flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm text-foreground transition-colors hover:bg-default focus-visible:outline-2 focus-visible:outline-focus';

export type ShareTicketsProps = { eventName: string };

/**
 * Sends this page's link into the buyer's own apps, where Nepali buyers keep things (decisions 449
 * and 867): the phone's share sheet where there is one, and otherwise WhatsApp, Viber and a copy.
 * Mela sends and pays for nothing here. The link is this page's own, token and all, which is why
 * the line under the actions says who it lets in. The menu is the browser's own popover, as the
 * event page's is (decision 586), so it costs no overlay library.
 */
export function ShareTickets({ eventName }: ShareTicketsProps) {
  const t = useTranslations('tickets.share');
  const menu = useRef<HTMLDivElement>(null);
  const { copied, copy } = useCopy();
  // Read from the window when pressed, so the server and the first render agree.
  const [url, setUrl] = useState('');
  const text = t('text', { event: eventName, url });
  const links = shareLinks(text, url);

  function share() {
    const address = window.location.href;
    const data = { title: eventName, text: t('text', { event: eventName, url: '' }), url: address };

    setUrl(address);

    if (typeof navigator.share === 'function' && navigator.canShare(data)) {
      // A buyer closing the sheet rejects the promise, which is no error of ours.
      navigator.share(data).catch(() => undefined);
    } else {
      menu.current?.togglePopover();
    }
  }

  return (
    <>
      <button
        aria-controls={MENU_ID}
        className={`${buttonVariants({ size: 'sm', variant: 'tertiary' })} w-full [anchor-name:--share-menu]`}
        type="button"
        onClick={share}
      >
        <ArrowShapeTurnUpRight aria-hidden />
        {t('label')}
      </button>
      <div
        ref={menu}
        aria-label={t('label')}
        className="site-popover share-menu w-64 rounded-2xl p-1.5"
        id={MENU_ID}
        popover="auto"
      >
        <ul className="flex flex-col">
          <li>
            <a className={ITEM} href={links.whatsapp} rel="noreferrer" target="_blank">
              {t('whatsapp')}
            </a>
          </li>
          {/* Viber opens only where its app is, which is a phone. */}
          <li className="hidden pointer-coarse:block">
            <a className={ITEM} href={links.viber}>
              {t('viber')}
            </a>
          </li>
          <li>
            <button className={ITEM} type="button" onClick={() => void copy(url)}>
              {copied ? <Check aria-hidden /> : <LinkIcon aria-hidden />}
              <span aria-live="polite">{copied ? t('copied') : t('copyLink')}</span>
            </button>
          </li>
        </ul>
      </div>
    </>
  );
}
