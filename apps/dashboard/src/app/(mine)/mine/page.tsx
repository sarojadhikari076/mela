import { Gift, LayoutCells, Ticket } from '@gravity-ui/icons';
import { Heading, Paragraph } from '@heroui/react';
import { languageOf, type OccasionSummary } from '@mela/contracts';
import { adDay, bsDate } from '@mela/i18n';
import type { Metadata, Route } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import type { ComponentType, ReactNode, SVGProps } from 'react';

import { FUNCTION_CARD } from '../../../components/functions/function-card-class';
import { NameStep } from '../../../components/mine/name-step';
import { getFunctions } from '../../../lib/server/functions';
import { getCurrentUser } from '../../../lib/server/session';
import { ButtonLink } from '../../../shared/button-link';
import { Panel } from '../../../shared/panel';
import { PageHeader } from '../../../shared/shell/page-header';
import { TextLink } from '../../../shared/text-link';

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
    <li className={`${FUNCTION_CARD} flex flex-col gap-3`}>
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

/** How many of the functions in planning Home lists, the soonest first. */
const COMING_UP = 3;

type ComingUpProps = { functions: readonly OccasionSummary[] };

/** The next functions in planning, each opening its console (A3). */
async function ComingUp({ functions }: ComingUpProps) {
  const [t, words, language] = await Promise.all([
    getTranslations('mine'),
    getTranslations('functions'),
    getLocale().then(languageOf),
  ]);

  return (
    <Panel
      action={
        <TextLink className="text-sm" href="/mine/functions">
          {t('allFunctions')}
        </TextLink>
      }
      title={t('comingUp')}
    >
      <ul className="flex flex-col divide-y divide-separator">
        {functions.map(({ id, title, kind, date }) => (
          <li
            key={id}
            className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5"
          >
            <TextLink className="font-medium" href={`/mine/functions/${id}` as Route}>
              {title || words(`kind.${kind}`)}
            </TextLink>
            <span className="text-sm text-muted">
              {date === null
                ? words('page.noDay')
                : `${bsDate(date, language)} · ${adDay(date, language)}`}
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/**
 * Mine's Home (ADR 0014, decisions 1123 and 1125): where an account with no organisation lands. It
 * asks a new account its name, shows the functions coming up, then offers what people come to Mela
 * for: planning a family's function, or setting up a business.
 */
export default async function MinePage() {
  const t = await getTranslations('mine');
  const [user, list] = await Promise.all([
    getCurrentUser().catch(() => null),
    getFunctions().catch(() => null),
  ]);
  const name = user?.name.trim() ?? '';
  const comingUp = (list?.occasions ?? [])
    .filter(({ status }) => status === 'PLANNING')
    .slice(0, COMING_UP);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader
        description={t('lead')}
        title={name === '' ? t('welcomeNoName') : t('welcome', { name })}
      />
      {name === '' && <NameStep />}
      {comingUp.length > 0 && <ComingUp functions={comingUp} />}
      <section aria-labelledby="mine-start" className="flex flex-col gap-3">
        <Heading className="text-lg font-semibold" id="mine-start" level={2}>
          {t('start')}
        </Heading>
        <ul className="grid gap-4 md:grid-cols-3">
          <StartCard
            action={<ButtonLink href="/mine/functions/new">{t('plan')}</ButtonLink>}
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
