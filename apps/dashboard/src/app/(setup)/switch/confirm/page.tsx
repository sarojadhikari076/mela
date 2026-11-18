import { Button, Heading, Paragraph } from '@heroui/react';
import { safeReturnPath } from '@mela/contracts';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { getActiveMembership, getMemberships } from '../../../../lib/server/session';
import { ButtonLink } from '../../../../shared/button-link';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('switchTeam');

  return { title: `${t('metaTitle')} · Mela` };
}

export type SwitchConfirmPageProps = {
  searchParams: Promise<{ org?: string; to?: string }>;
};

/**
 * Asked when a team link arrives from another site (decision 734): one button that posts the
 * switch, so the team someone is working in only changes when they say so.
 */
export default async function SwitchConfirmPage({ searchParams }: SwitchConfirmPageProps) {
  const { org = '', to } = await searchParams;
  const [t, memberships, current] = await Promise.all([
    getTranslations('switchTeam'),
    getMemberships(),
    getActiveMembership(),
  ]);
  const target = memberships.find(({ id }) => id === org);
  const destination = safeReturnPath(to) ?? '/';

  if (!target) {
    return (
      <div className="flex flex-col gap-4">
        <Heading level={1} className="text-2xl">
          {t('notMemberHeading')}
        </Heading>
        <Paragraph className="text-muted">{t('notMemberLead')}</Paragraph>
        <ButtonLink href="/">{t('back')}</ButtonLink>
      </div>
    );
  }

  return (
    <form action="/switch" className="flex flex-col gap-4" method="post">
      <input name="org" type="hidden" value={target.id} />
      <input name="to" type="hidden" value={destination} />
      <Heading level={1} className="text-2xl">
        {t('heading', { organisation: target.name })}
      </Heading>
      {current && current.id !== target.id && (
        <Paragraph className="text-muted">
          {t('lead', { organisation: target.name, current: current.name })}
        </Paragraph>
      )}
      <div className="flex flex-col gap-2">
        <Button fullWidth type="submit">
          {t('open', { organisation: target.name })}
        </Button>
        <ButtonLink href="/" variant="secondary">
          {current ? t('stay', { current: current.name }) : t('back')}
        </ButtonLink>
      </div>
    </form>
  );
}
