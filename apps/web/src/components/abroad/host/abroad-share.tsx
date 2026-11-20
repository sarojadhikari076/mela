'use client';

import { Copy, Display, Eye, PaperPlane } from '@gravity-ui/icons';
import { Button, Paragraph, buttonVariants } from '@heroui/react';
import type { FamilyBooking } from '@mela/contracts';
import { useBrowserValue } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Link } from '../../../i18n/navigation';
import { abroadLink } from '../../../lib/abroad';

const origin = () => window.location.origin;

export type AbroadShareProps = { booking: FamilyBooking; pageKey: string };

/**
 * The page's link, sent from the host's phone into WhatsApp or Viber at no cost (rule 6), in
 * Nepali by default (decision 964); and the hall's screen, for the TV at the function.
 */
export function AbroadShare({ booking, pageKey }: AbroadShareProps) {
  const t = useTranslations('abroad.host');
  const occasions = useTranslations('family.occasion');
  const [isCopied, setCopied] = useState(false);
  const link = abroadLink(useBrowserValue(origin, ''), pageKey);
  const message = encodeURIComponent(
    t('shareText', {
      family: booking.familyName,
      occasion: occasions(booking.occasion),
      link,
    }),
  );
  const linkClass = buttonVariants({ size: 'sm', variant: 'secondary' });

  return (
    <div className="flex flex-col gap-3">
      <Paragraph className="break-all text-sm text-muted">{link}</Paragraph>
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
      <div className="flex flex-wrap gap-2">
        <Link
          className={buttonVariants({ size: 'sm', variant: 'tertiary' })}
          href={`/a/${pageKey}`}
        >
          <Eye aria-hidden />
          {t('view')}
        </Link>
        <Link
          className={buttonVariants({ size: 'sm', variant: 'tertiary' })}
          href={`/a/${pageKey}/screen`}
        >
          <Display aria-hidden />
          {t('screen')}
        </Link>
      </div>
      <Paragraph className="text-muted" size="sm">
        {t('screenHint')}
      </Paragraph>
    </div>
  );
}
