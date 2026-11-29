'use client';

import { Display, Eye } from '@gravity-ui/icons';
import { Paragraph, buttonVariants } from '@heroui/react';
import { abroadLink } from '@mela/buyer-core';
import type { FamilyBooking } from '@mela/contracts';
import { useBrowserValue } from '@mela/ui';
import { useTranslations } from 'next-intl';

import { Link } from '../../../i18n/navigation';
import { ShareToApps } from '../../share-to-apps';

const origin = () => window.location.origin;

export type AbroadShareProps = { booking: FamilyBooking; pageKey: string };

/**
 * The page's link, sent from the host's phone into WhatsApp or Viber at no cost (rule 6), in
 * Nepali by default (decision 964); and the hall's screen, for the TV at the function.
 */
export function AbroadShare({ booking, pageKey }: AbroadShareProps) {
  const t = useTranslations('abroad.host');
  const occasions = useTranslations('family.occasion');
  const link = abroadLink(useBrowserValue(origin, ''), pageKey);
  const text = t('shareText', {
    family: booking.familyName,
    occasion: occasions(booking.occasion),
    link,
  });

  return (
    <div className="flex flex-col gap-3">
      <Paragraph className="break-all text-sm text-muted">{link}</Paragraph>
      <ShareToApps text={text} url={link} />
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
