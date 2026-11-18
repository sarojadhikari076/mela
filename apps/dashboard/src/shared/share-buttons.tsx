'use client';

import { Copy, PaperPlane } from '@gravity-ui/icons';
import { Button, buttonVariants, toast } from '@heroui/react';
import { useTranslations } from 'next-intl';

export type ShareButtonsProps = {
  link: string;
  /** The message sent with it, already in the reader's language and with the link inside. */
  text: string;
};

/**
 * A link sent from the organiser's own phone, where people in Nepal talk: WhatsApp or Viber with
 * the message written, at no cost, or the link copied.
 */
export function ShareButtons({ link, text }: ShareButtonsProps) {
  const t = useTranslations('share');
  const message = encodeURIComponent(text);
  const linkClass = buttonVariants({ size: 'sm', variant: 'secondary' });

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        size="sm"
        variant="secondary"
        onPress={() => {
          void navigator.clipboard.writeText(link).then(
            () => toast.success(t('copied')),
            () => toast.danger(t('copyFailed')),
          );
        }}
      >
        <Copy aria-hidden />
        {t('copy')}
      </Button>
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
    </div>
  );
}
