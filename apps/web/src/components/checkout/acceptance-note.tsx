import { Paragraph } from '@heroui/react';
import { useTranslations } from 'next-intl';

import { Link as NextLink } from '../../i18n/navigation';

const LINK = 'text-link';

/**
 * Shown at the moment a buyer commits, which is the Pay button on a paid order and Get tickets on
 * a free one. The organiser's refund policy is already on the event page and in the summary, so
 * this points at it rather than repeating it.
 */
export function AcceptanceNote() {
  const t = useTranslations('checkout.form');

  return (
    <Paragraph size="sm" className="text-center text-pretty text-muted">
      {t.rich('agree', {
        terms: (chunks) => (
          <NextLink className={LINK} href="/terms">
            {chunks}
          </NextLink>
        ),
        privacy: (chunks) => (
          <NextLink className={LINK} href="/privacy">
            {chunks}
          </NextLink>
        ),
      })}
    </Paragraph>
  );
}
