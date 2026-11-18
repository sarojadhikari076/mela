'use client';

import { useTranslations } from 'next-intl';

import { ShareButtons } from '../../shared/share-buttons';

export type ReceiptShareProps = { link: string; venueName: string };

/**
 * Sends the family their receipt's link from the manager's own phone (doc 22's rule 6). The SMS
 * went already, when the money was seen; this is for a family who wants it where they talk.
 */
export function ReceiptShare({ link, venueName }: ReceiptShareProps) {
  const t = useTranslations('money.payment');

  return <ShareButtons link={link} text={t('shareText', { venue: venueName, link })} />;
}
