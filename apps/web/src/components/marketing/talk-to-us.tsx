import { CommentDot, Envelope, Handset } from '@gravity-ui/icons';
import { useTranslations } from 'next-intl';

import { salesContact } from '../../lib/contact';

export type TalkToUsProps = { className?: string };

/**
 * A person to ask, under a page's closing call. WhatsApp first where there is a number, because
 * that is how organisers in Nepal expect to reach a business, then a phone, and email always
 * (decisions 584 and 784).
 */
export function TalkToUs({ className = '' }: TalkToUsProps) {
  const t = useTranslations('marketing.common');
  const { email, whatsapp, phone } = salesContact();
  const link =
    'inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted transition-colors hover:text-foreground';

  return (
    <div className={`flex flex-wrap items-center gap-x-6 gap-y-1 ${className}`}>
      <span className="text-sm text-muted">{t('talkToUs')}</span>
      {whatsapp && (
        <a className={link} href={whatsapp} rel="noopener" target="_blank">
          <CommentDot aria-hidden className="size-4" />
          {t('talkOnWhatsApp')}
        </a>
      )}
      {phone && (
        <a className={link} href={phone}>
          <Handset aria-hidden className="size-4" />
          {t('callUs')}
        </a>
      )}
      <a className={link} href={`mailto:${email}`}>
        <Envelope aria-hidden className="size-4" />
        {t('emailUs', { email })}
      </a>
    </div>
  );
}
