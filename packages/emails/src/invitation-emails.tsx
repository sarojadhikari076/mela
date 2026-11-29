import { storefrontPath, type Language } from '@mela/contracts';
import { adDay, bsDate } from '@mela/i18n';

import { TextLink } from './components/actions.js';
import type { DetailRow } from './components/blocks.js';
import type { EmailSite } from './components/layout.js';
import { InLanguage, translatorFor } from './i18n.js';
import { renderEmail, type RenderedEmail } from './render.js';
import { NoticeEmail } from './templates/notice-email.js';

/** Where a function is: a palace by its name, or a local level and ward at home. */
export type InvitedPlace = { venue: string } | { localLevel: string; ward: number | null };

export type FunctionInvitationEmailArgs = {
  site: EmailSite;
  language: Language;
  /** The function's own name, or a palace family's; blank when it has neither. */
  functionName: string;
  householdName: string;
  /** The function's calendar day, or null while it isn't fixed. */
  date: string | null;
  /** Null while it isn't decided. */
  place: InvitedPlace | null;
  /** The household's own link, its key after the `#`. */
  link: string;
};

/**
 * A household's invitation to a family's function (ADR 0015), emailed when no Mela account has its
 * mobile or address: whose it is, the day and the place, a button to the household's own link, and
 * a line about the app that keeps it. Nothing of the family's guests, numbers or money.
 */
export function renderFunctionInvitationEmail({
  site,
  language,
  functionName,
  householdName,
  date,
  place,
  link,
}: FunctionInvitationEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);
  const named = functionName.trim() !== '';
  const appUrl = `${site.webUrl}${storefrontPath(language, '/app')}`;
  const where =
    place === null
      ? t('functionInvite.notDecided')
      : 'venue' in place
        ? place.venue
        : place.ward === null
          ? place.localLevel
          : t('functionInvite.ward', { place: place.localLevel, ward: place.ward });
  const details: DetailRow[] = [
    {
      label: t('functionInvite.day'),
      // The Bikram Sambat day a family names, with the AD day beside it (decision 439).
      value:
        date === null
          ? t('functionInvite.notDecided')
          : `${bsDate(date, language)} · ${adDay(date, language)}`,
    },
    { label: t('functionInvite.place'), value: where },
  ];

  return renderEmail(
    named
      ? t('functionInvite.subject', { function: functionName })
      : t('functionInvite.subjectUntitled'),
    <InLanguage language={language}>
      <NoticeEmail
        action={{ url: link, label: t('functionInvite.action'), showLink: true }}
        audience="buyer"
        details={details}
        eyebrow={named ? functionName : t('functionInvite.eyebrow')}
        footer={
          <>
            {named
              ? t('functionInvite.footer', { function: functionName })
              : t('functionInvite.footerUntitled')}{' '}
            {t.rich('functionInvite.app', {
              link: (chunks) => <TextLink href={appUrl}>{chunks}</TextLink>,
            })}
          </>
        }
        heading={t('functionInvite.heading')}
        paragraphs={[t('functionInvite.body', { household: householdName })]}
        preview={t('functionInvite.preview')}
        site={site}
      />
    </InLanguage>,
  );
}
