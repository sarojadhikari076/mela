import { Envelope, Gift, Ticket } from '@gravity-ui/icons';
import { Card, Heading, Paragraph } from '@heroui/react';
import { PageTitle } from '@mela/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { ButtonLink } from '../../../../components/me/ui/links';
import { PageShell } from '../../../../components/page-shell';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('appPage');

  return { title: t('metaTitle'), description: t('lead') };
}

const FEATURES = [
  { key: 'tickets', icon: Ticket },
  { key: 'functions', icon: Gift },
  { key: 'invitations', icon: Envelope },
] as const;

/**
 * Mela's app for the people who take what its providers offer (ADR 0015), where an invitation's
 * email and the public invitation send a guest. The stores come with M0's developer accounts;
 * until then the page says so and opens the same things on the web, in `/me`.
 */
export default async function AppPage() {
  const t = await getTranslations('appPage');

  return (
    <PageShell width="reading">
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-3">
          <PageTitle density="public">{t('title')}</PageTitle>
          <Paragraph className="text-lg text-pretty text-muted">{t('lead')}</Paragraph>
        </div>
        <ul className="grid gap-4 sm:grid-cols-3">
          {FEATURES.map(({ key, icon: Icon }) => (
            <li key={key}>
              <Card className="h-full gap-2 p-5">
                <Icon aria-hidden className="size-5 text-accent" />
                <Heading className="text-base font-semibold" level={2}>
                  {t(`${key}.title`)}
                </Heading>
                <Paragraph className="text-muted" size="sm">
                  {t(`${key}.body`)}
                </Paragraph>
              </Card>
            </li>
          ))}
        </ul>
        <Card className="gap-3 p-5">
          <Heading className="text-base font-semibold" level={2}>
            {t('storesTitle')}
          </Heading>
          <Paragraph className="text-muted" size="sm">
            {t('storesBody')}
          </Paragraph>
          <ButtonLink className="self-start" href="/me">
            {t('onTheWeb')}
          </ButtonLink>
        </Card>
      </div>
    </PageShell>
  );
}
