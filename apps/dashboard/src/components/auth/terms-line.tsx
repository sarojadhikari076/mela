import { Link, Paragraph } from '@heroui/react';
import { getLocale, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';

type TermsLineProps = {
  /** `auth.terms` on sign-up and sign-in, `organisation.terms` where an organisation is made. */
  kind?: 'account' | 'organization';
};

/**
 * One line at the point of commitment, as buyers get (decision 303): no tick box, and the
 * storefront's own pages, in the reader's language (decision 762).
 */
export async function TermsLine({ kind = 'account' }: TermsLineProps) {
  const t = await getTranslations(kind === 'account' ? 'auth' : 'organisation');
  const prefix = (await getLocale()) === 'ne' ? '/ne' : '';
  const base = `${process.env.WEB_URL ?? ''}${prefix}`;
  const link = (path: string) =>
    function TermsLink(chunks: ReactNode) {
      return (
        <Link className="text-xs" href={`${base}${path}`} rel="noopener" target="_blank">
          {chunks}
        </Link>
      );
    };

  return (
    <Paragraph className="text-xs text-muted">
      {t.rich('terms', {
        // An account is anyone's (decision 1123); the organiser's terms come with an organisation.
        terms: link(kind === 'account' ? '/terms' : '/organiser-terms'),
        privacy: link('/privacy'),
      })}
    </Paragraph>
  );
}
