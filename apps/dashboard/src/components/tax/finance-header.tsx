import { Receipt } from '@gravity-ui/icons';
import { buttonVariants } from '@heroui/react';
import NextLink from 'next/link';
import { getTranslations } from 'next-intl/server';

import { PageHeader } from '../../shared/shell/page-header';

export type FinanceHeaderProps = { currency: string; title: string; description: string };

/** Finance's header, with Nepal's entertainment tax (decision 469) for a rupee organisation. */
export async function FinanceHeader({ currency, title, description }: FinanceHeaderProps) {
  const t = await getTranslations('finance');

  return (
    <PageHeader
      actions={
        currency === 'NPR' ? (
          <NextLink
            className={buttonVariants({ size: 'sm', variant: 'secondary' })}
            href="/finance/entertainment-tax"
          >
            <Receipt aria-hidden />
            {t('entertainmentTax')}
          </NextLink>
        ) : undefined
      }
      description={description}
      title={title}
    />
  );
}
