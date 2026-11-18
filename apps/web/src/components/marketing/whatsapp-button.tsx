import { CommentDot } from '@gravity-ui/icons';
import { useTranslations } from 'next-intl';

import { salesContact, whatsappWith } from '../../lib/contact';

/**
 * A chat with Mela, pinned to the corner of the organiser and venue pages once `SALES_WHATSAPP` is
 * set (decision 784). Organisers and palace owners in Nepal do business on WhatsApp first.
 */
export function WhatsAppButton() {
  const t = useTranslations('marketing.common');
  const { whatsapp } = salesContact();

  if (!whatsapp) {
    return null;
  }

  return (
    <a
      className="press fixed right-4 bottom-4 z-20 inline-flex min-h-12 items-center gap-2 rounded-full bg-success px-5 text-sm font-semibold whitespace-nowrap text-success-foreground shadow-lg print:hidden"
      href={whatsappWith(whatsapp, t('whatsappText'))}
      rel="noopener"
      target="_blank"
    >
      <CommentDot aria-hidden className="size-5" />
      {t('whatsappButton')}
    </a>
  );
}
