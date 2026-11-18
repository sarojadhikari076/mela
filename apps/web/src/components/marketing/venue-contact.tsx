import { ArrowRight, CommentDot, Envelope, Handset } from '@gravity-ui/icons';
import { buttonVariants } from '@heroui/react';
import { useTranslations } from 'next-intl';

import { salesContact, whatsappWith } from '../../lib/contact';

/**
 * How a palace reaches Mela: WhatsApp first, then a phone call, then email (decision 785). The
 * primary is the first that's set, so there is never a dead button (decision 584).
 */
export function VenueContact() {
  const t = useTranslations('marketing.palaces');
  const { whatsapp, phone, email } = salesContact();
  const primary = 'press';
  const secondary = { variant: 'tertiary', size: 'lg' } as const;
  const arrow = (
    <span className="lean">
      <ArrowRight aria-hidden />
    </span>
  );

  return (
    <>
      {whatsapp ? (
        <a
          className={buttonVariants({ size: 'lg', className: primary })}
          href={whatsappWith(whatsapp, t('whatsappText'))}
          rel="noopener"
          target="_blank"
        >
          <CommentDot aria-hidden />
          {t('whatsapp')}
          {arrow}
        </a>
      ) : null}
      {phone ? (
        <a
          className={buttonVariants(whatsapp ? secondary : { size: 'lg', className: primary })}
          href={phone}
        >
          <Handset aria-hidden />
          {t('call')}
        </a>
      ) : null}
      {!whatsapp && !phone && (
        <a className={buttonVariants({ size: 'lg', className: primary })} href={`mailto:${email}`}>
          <Envelope aria-hidden />
          {t('email')}
          {arrow}
        </a>
      )}
    </>
  );
}
