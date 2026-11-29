import { languageOf } from '@mela/contracts';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import {
  invitationName,
  PublicInvitationView,
} from '../../../../../components/invite/public-invitation';
import { PageShell } from '../../../../../components/page-shell';
import { adDay } from '../../../../../lib/palace-dates';
import { readPublicInvitation } from '../../../../../lib/public-invitation';

const BUILD_CHECK_CODE = '__build-check__';

type Props = PageProps<'/[locale]/invite/[code]'>;

export const instant = false;

/** Cache Components needs one path to check the route against at build time. */
export function generateStaticParams() {
  return [{ code: BUILD_CHECK_CODE }];
}

async function invitationOf(params: Props['params']) {
  const { code, locale } = await params;

  return {
    language: languageOf(locale),
    invitation: code === BUILD_CHECK_CODE ? null : await readPublicInvitation(code),
  };
}

/**
 * What a chat or a post shows of the link before it is opened: the function's name and its day.
 * Never in a search engine's index: it's the family's to share, not Mela's to list.
 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { invitation, language } = await invitationOf(params);
  const t = await getTranslations({ locale: language, namespace: 'invite' });

  if (!invitation) {
    return { title: t('missingTitle'), robots: { index: false } };
  }

  const name = await invitationName(invitation);
  const { date } = invitation.function;
  const description =
    date === null ? t('metaUndated') : t('metaDated', { day: adDay(date, language) });

  return {
    title: t('metaTitle', { name }),
    description,
    openGraph: { title: t('metaTitle', { name }), description },
    robots: { index: false },
  };
}

/** A function's public invitation (ADR 0015), from the link its family shared. */
export default async function PublicInvitationPage({ params }: Props) {
  const { invitation, language } = await invitationOf(params);

  if (!invitation) {
    notFound();
  }

  return (
    <PageShell width="reading">
      <PublicInvitationView invitation={invitation} language={language} />
    </PageShell>
  );
}
