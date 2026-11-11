import { languageOf } from '@mela/contracts';
import { formatDateIn } from '@mela/i18n';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { Link as NextLink } from '../../i18n/navigation';
import { LEGAL_UPDATED, LEGAL_UPDATED_ON } from '../../lib/legal';
import { Container } from '../marketing/layout';

export type LegalBlock =
  | { readonly kind: 'text'; readonly node: ReactNode }
  | { readonly kind: 'list'; readonly items: readonly ReactNode[] };

/** A paragraph. Written as a function so the pages below hold words and nothing else. */
export function text(node: ReactNode): LegalBlock {
  return { kind: 'text', node };
}

/** A bulleted list, for the clauses that are really a set of cases. */
export function bullets(items: readonly ReactNode[]): LegalBlock {
  return { kind: 'list', items };
}

export type LegalSection = {
  readonly heading: string;
  readonly clauses: readonly LegalBlock[];
};

/** One legal page in one language: what its address, its search result and its body say. */
export type LegalContent = {
  readonly title: string;
  readonly description: string;
  readonly summary: string;
  readonly sections: readonly LegalSection[];
};

export type LegalLinkProps = { href: string; children: ReactNode };

/** An inline link in prose, styled as the event pages style theirs. */
export function LegalLink({ href, children }: LegalLinkProps) {
  return (
    <NextLink className="text-link" href={href}>
      {children}
    </NextLink>
  );
}

export type LegalDocumentProps = {
  title: string;
  summary: string;
  sections: readonly LegalSection[];
  /** The page's English address, which a translation points back to. */
  path: string;
  children?: ReactNode;
};

/**
 * Every legal page renders from this, so the plain prose tags live in one file and the pages
 * themselves hold nothing but their words. Sections are numbered, so a clause can be quoted.
 *
 * This is the one file doc 18's native-JSX rule is off for, which decision 303 anticipated. It is
 * not a bypass of `Paragraph` and `Heading`: a legal document has its own type scale — a numbered
 * `h2` whose number is a monospace span, clause paragraphs set in muted text, and tight bulleted
 * lists — and every tag here is part of it. HeroUI's `Prose` was the other candidate and would
 * fight it, since it sets `p` to `leading-7` and `ul` to `my-4 ps-6`, undoing the rhythm these
 * pages were written to.
 */
/* eslint-disable no-restricted-syntax -- the prose tags are this component's whole job; see above */
export function LegalDocument({ title, summary, sections, path, children }: LegalDocumentProps) {
  const t = useTranslations('legal');
  const language = languageOf(useLocale());
  const updated =
    language === 'en'
      ? LEGAL_UPDATED
      : formatDateIn(LEGAL_UPDATED_ON, { timeZone: 'UTC', language });

  return (
    <Container className="flex max-w-3xl flex-col gap-10 py-16 sm:py-24">
      <header className="flex flex-col gap-4">
        {/* A translation says so first, and sends a reader who needs the exact words to the ones
            that count: a plain link, because the English page is another document (decision 440). */}
        {language !== 'en' && (
          <p className="rounded-lg border border-separator bg-surface p-3 text-sm text-muted">
            {t.rich('translation', {
              link: (chunks) => (
                <a className="text-link" href={path} hrefLang="en">
                  {chunks}
                </a>
              ),
            })}
          </p>
        )}
        <h1 className="text-4xl leading-[1.05] text-balance sm:text-5xl">{title}</h1>
        <p className="text-lg text-pretty text-muted">{summary}</p>
        <p className="text-sm text-muted">{t('lastUpdated', { date: updated })}</p>
      </header>
      {children}
      <div className="flex flex-col gap-10">
        {sections.map(({ heading, clauses }, index) => (
          <section key={heading} className="flex flex-col gap-3">
            <h2 className="flex gap-3 text-xl sm:text-2xl">
              <span aria-hidden className="font-mono text-accent tabular-nums">
                {index + 1}
              </span>
              {heading}
            </h2>
            {clauses.map((clause, clauseIndex) =>
              clause.kind === 'list' ? (
                <ul
                  key={clauseIndex}
                  className="flex list-disc flex-col gap-2 pl-5 text-pretty text-muted"
                >
                  {clause.items.map((item, itemIndex) => (
                    <li key={itemIndex}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p key={clauseIndex} className="text-pretty text-muted">
                  {clause.node}
                </p>
              ),
            )}
          </section>
        ))}
      </div>
    </Container>
  );
}
