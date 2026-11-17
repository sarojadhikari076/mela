'use client';

import { Copy, PaperPlane } from '@gravity-ui/icons';
import { Button, buttonVariants, toast } from '@heroui/react';
import { useTranslations } from 'next-intl';

export type ReceiptShareProps = { link: string; venueName: string };

/**
 * Sends the family their receipt's link from the manager's own phone (doc 22's rule 6): WhatsApp
 * or Viber with the text written, at no cost, or the link copied. The SMS went already, when the
 * money was seen; this is for a family who wants it where they talk.
 */
export function ReceiptShare({ link, venueName }: ReceiptShareProps) {
  const t = useTranslations('money.payment');
  const text = encodeURIComponent(t('shareText', { venue: venueName, link }));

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
        className={buttonVariants({ size: 'sm', variant: 'secondary' })}
        href={`https://wa.me/?text=${text}`}
        rel="noreferrer"
        target="_blank"
      >
        <PaperPlane aria-hidden />
        {t('whatsapp')}
      </a>
      <a
        className={buttonVariants({ size: 'sm', variant: 'secondary' })}
        href={`viber://forward?text=${text}`}
        rel="noreferrer"
      >
        <PaperPlane aria-hidden />
        {t('viber')}
      </a>
    </div>
  );
}
