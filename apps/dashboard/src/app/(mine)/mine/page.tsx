import { ArrowUpRightFromSquare, Gift, LayoutCells, Ticket } from '@gravity-ui/icons';
import { buttonVariants, Heading, Paragraph } from '@heroui/react';
import { storefrontPath } from '@mela/contracts';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import type { ComponentType, ReactNode, SVGProps } from 'react';

import { NameStep } from '../../../components/mine/name-step';
import { getCurrentUser } from '../../../lib/server/session';
import { ButtonLink } from '../../../shared/button-link';
import { PageHeader } from '../../../shared/shell/page-header';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('mine');

  return { title: `${t('metaTitle')} · Mela` };
}

type StartCardProps = {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  lead: string;
  action: ReactNode;
};

/** One thing a person comes to Mela to do, with the way to start it. */
function StartCard({ icon: Icon, title, lead, action }: StartCardProps) {
  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-separator bg-surface p-5 text-surface-foreground">
      <span
        aria-hidden
        className="flex size-10 items-center justify-center rounded-xl bg-accent-soft text-accent-soft-foreground"
      >
        <Icon className="size-5" />
      </span>
      <div className="flex grow flex-col gap-1">
        <Heading className="text-base font-semibold" level={3}>
          {title}
        </Heading>
        <Paragraph className="text-muted" size="sm">
          {lead}
        </Paragraph>
      </div>
      <div>{action}</div>
    </li>
  );
}

/**
 * Mine's Home (ADR 0014, decision 1123): where an account with no organisation lands. It asks a
 * new account its name, then offers what people come to Mela for: planning a family's function,
 * which Phase A brings into Mine and opens on the storefront until then, or setting up a business.
 */
export default async function MinePage() {
  const t = await getTranslations('mine');
  const user = await getCurrentUser().catch(() => null);
  const locale = await getLocale();
  const name = user?.name.trim() ?? '';
  const functions = `${process.env.WEB_URL ?? ''}${storefrontPath(locale === 'ne' ? 'ne' : 'en', '/functions')}`;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader
        description={t('lead')}
        title={name === '' ? t('welcomeNoName') : t('welcome', { name })}
      />
      {name === '' && <NameStep />}
      <section aria-labelledby="mine-start" className="flex flex-col gap-3">
        <Heading className="text-lg font-semibold" id="mine-start" level={2}>
          {t('start')}
        </Heading>
        <ul className="grid gap-4 md:grid-cols-3">
          <StartCard
            action={
              // The storefront's, until Phase A's A3 brings functions into Mine.
              <a className={buttonVariants()} href={functions}>
                {t('plan')}
                <ArrowUpRightFromSquare aria-hidden />
              </a>
            }
            icon={Gift}
            lead={t('planLead')}
            title={t('planTitle')}
          />
          <StartCard
            action={
              <ButtonLink href="/organizations/new" variant="secondary">
                {t('business')}
              </ButtonLink>
            }
            icon={Ticket}
            lead={t('ticketsLead')}
            title={t('ticketsTitle')}
          />
          <StartCard
            action={
              <ButtonLink href="/organizations/new" variant="secondary">
                {t('business')}
              </ButtonLink>
            }
            icon={LayoutCells}
            lead={t('venueLead')}
            title={t('venueTitle')}
          />
        </ul>
      </section>
    </div>
  );
}
