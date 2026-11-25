'use client';

import { Copy, PaperPlane } from '@gravity-ui/icons';
import { Button, Paragraph, buttonVariants } from '@heroui/react';
import type { FamilyBooking } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

export type FamilyShareProps = { booking: FamilyBooking };

/**
 * The page's own link, sent from the host's phone into WhatsApp or Viber at no cost (rule 6). It
 * opens nothing by itself: whoever taps it proves their own number first (decision 922).
 */
export function FamilyShare({ booking }: FamilyShareProps) {
  const t = useTranslations('family.delegates');
  const [isCopied, setCopied] = useState(false);
  const link =
    typeof window === 'undefined' ? '' : `${window.location.origin}/mine/functions/${booking.id}`;
  const message = encodeURIComponent(
    t('shareText', { family: booking.familyName, venue: booking.venueName, link }),
  );
  const linkClass = buttonVariants({ size: 'sm', variant: 'secondary' });

  return (
    <div className="flex flex-col gap-2 border-t border-separator pt-3">
      <Paragraph size="sm">{t('shareTitle')}</Paragraph>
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
