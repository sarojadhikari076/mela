'use client';

import { CircleCheck } from '@gravity-ui/icons';
import { buttonVariants, Heading, Paragraph } from '@heroui/react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

import { Link } from '../../i18n/navigation';

export type SentProps = { reference: string; slug: string };

export function Sent({ reference, slug }: SentProps) {
  const t = useTranslations('issues.sent');
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <CircleCheck aria-hidden className="size-8 text-success" />
      <Heading level={1} ref={heading} className="text-2xl outline-none sm:text-3xl" tabIndex={-1}>
        {t('heading')}
      </Heading>
      <Paragraph>
        {t.rich('reference', {
          reference,
          ref: (chunks) => <strong className="font-mono">{chunks}</strong>,
        })}
      </Paragraph>
      <Paragraph size="sm" className="text-muted">
        {t('noEmail')}
      </Paragraph>
      <Link
        className={buttonVariants({ variant: 'secondary', className: 'self-start' })}
        href={`/e/${slug}`}
      >
        {t('back')}
      </Link>
    </div>
  );
}
