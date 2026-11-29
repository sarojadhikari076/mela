'use client';

import { Paragraph } from '@heroui/react';
import { languageOf, storefrontPath, type FamilyBooking } from '@mela/contracts';
import { useLocale, useTranslations } from 'next-intl';

import { ShareToApps } from '../../share-to-apps';

export type FamilyShareProps = { booking: FamilyBooking };

/**
 * The page's own link, sent from the host's phone into WhatsApp or Viber at no cost (rule 6). It
 * opens nothing by itself: whoever taps it proves their own number first (decision 922).
 */
export function FamilyShare({ booking }: FamilyShareProps) {
  const t = useTranslations('family.delegates');
  const language = languageOf(useLocale());
  const link =
    typeof window === 'undefined'
      ? ''
      : `${window.location.origin}${storefrontPath(language, `/me/functions/${booking.id}`)}`;
  const text = t('shareText', { family: booking.familyName, venue: booking.venueName, link });

  return (
    <div className="flex flex-col gap-2 border-t border-separator pt-3">
      <Paragraph size="sm">{t('shareTitle')}</Paragraph>
      <ShareToApps text={text} url={link} />
    </div>
  );
}
