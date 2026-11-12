'use client';

import { ArrowShapeTurnUpRight } from '@gravity-ui/icons';
import { buttonVariants, Paragraph } from '@heroui/react';
import { useTranslations } from 'next-intl';

export type ShareTicketsProps = { eventName: string };

/**
 * Sends this page's link into the buyer's own WhatsApp or Viber, where Nepali buyers keep things
 * (decision 449). Mela sends and pays for nothing here: the buyer's app does the sending. The
 * link is this page's own, token and all, so the line above the buttons says who it lets in.
 */
export function ShareTickets({ eventName }: ShareTicketsProps) {
  const t = useTranslations('tickets.share');
  const text = encodeURIComponent(t('text', { event: eventName, url: window.location.href }));
  const secondary = buttonVariants({ size: 'sm', variant: 'secondary' });

  return (
    <div className="flex flex-col gap-2">
      <Paragraph size="xs" className="text-muted">
        {t('warning')}
      </Paragraph>
      <div className="flex flex-wrap gap-2">
        <a
          className={secondary}
          href={`https://wa.me/?text=${text}`}
          rel="noreferrer"
          target="_blank"
        >
          <ArrowShapeTurnUpRight aria-hidden />
          {t('whatsapp')}
        </a>
        <a className={secondary} href={`viber://forward?text=${text}`}>
          <ArrowShapeTurnUpRight aria-hidden />
          {t('viber')}
        </a>
      </div>
    </div>
  );
}
