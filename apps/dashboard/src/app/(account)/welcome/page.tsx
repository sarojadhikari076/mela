import { ArrowUpRightFromSquare, Briefcase, ChevronRight, House, Ticket } from '@gravity-ui/icons';
import { Heading, Link, Paragraph } from '@heroui/react';
import { StatusChip } from '@mela/ui';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import type { ComponentType, ReactNode, SVGProps } from 'react';

import { getActiveMembership, getCurrentUser } from '../../../lib/server/session';
import { storefrontUrl } from '../../../lib/server/storefront';
import { AppLink } from '../../../shared/app-link';
import { PageHeader } from '../../../shared/shell/page-header';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('welcome');

  return { title: `${t('metaTitle')} · Mela` };
}

/** One row's look, a link the width of the column, as the organisation form's choices are drawn. */
const ROW =
  'group flex items-center gap-4 rounded-lg border border-border bg-surface p-4 outline-none transition-colors hover:bg-surface-secondary focus-visible:ring-2 focus-visible:ring-focus';

type ChoiceProps = {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  lead: string;
  /** Beside the title, such as "Soon". */
  badge?: ReactNode;
  /** The way onward, after the words. */
  trailing: ComponentType<SVGProps<SVGSVGElement>>;
};

/** What the row says: the kind of business, a line on what Mela does for it, and where it goes. */
function Choice({ icon: Icon, title, lead, badge, trailing: Trailing }: ChoiceProps) {
  return (
    <>
      <Icon aria-hidden className="size-5 shrink-0 text-muted" />
      <span className="flex min-w-0 grow flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-2 font-medium">
          {title}
          {badge}
        </span>
        <span className="text-sm text-muted">{lead}</span>
      </span>
      <Trailing aria-hidden className="size-4 shrink-0 text-muted" />
    </>
  );
}

/**
 * Where someone signed in with no organisation lands (ADR 0015): the dashboard is for businesses,
 * so it asks what theirs does, each way into setting one up. Offering a service waits on vendors
 * joining Mela (doc 24's K2), so it goes to the storefront's waitlist (decision 1104). A family's
 * own functions and tickets are in Mela, the storefront and the app, and a quiet line says so.
 */
export default async function WelcomePage() {
  const [user, active, t] = await Promise.all([
    getCurrentUser(),
    getActiveMembership().catch(() => null),
    getTranslations('welcome'),
  ]);

  // Someone with an organisation has its Home to go to.
  if (active) {
    redirect('/');
  }

  const [waitlist, mela] = await Promise.all([storefrontUrl('/vendors'), storefrontUrl('/me')]);
  const name = user?.name.trim().split(/\s+/)[0] ?? '';

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8">
      <PageHeader description={t('lead')} title={name ? t('title', { name }) : t('titleNoName')} />

      <section aria-labelledby="welcome-start" className="flex flex-col gap-3">
        <Heading className="text-base font-semibold" id="welcome-start" level={2}>
          {t('question')}
        </Heading>
        <ul className="flex flex-col gap-2">
          <li>
            <AppLink className={ROW} href="/organizations/new?offers=TICKETS">
              <Choice
                icon={Ticket}
                lead={t('ticketsLead')}
                title={t('ticketsTitle')}
                trailing={ChevronRight}
              />
            </AppLink>
          </li>
          <li>
            <AppLink className={ROW} href="/organizations/new?offers=VENUE">
              <Choice
                icon={House}
                lead={t('venueLead')}
                title={t('venueTitle')}
                trailing={ChevronRight}
              />
            </AppLink>
          </li>
          <li>
            <a className={ROW} href={waitlist} rel="noopener" target="_blank">
              <Choice
                badge={<StatusChip tone="neutral">{t('soon')}</StatusChip>}
                icon={Briefcase}
                lead={t('servicesLead')}
                title={t('servicesTitle')}
                trailing={ArrowUpRightFromSquare}
              />
            </a>
          </li>
        </ul>
      </section>

      <Paragraph className="text-muted" size="sm">
        {t.rich('mela', {
          link: (chunks) => (
            <Link className="text-link" href={mela} rel="noopener" target="_blank">
              {chunks}
            </Link>
          ),
        })}
      </Paragraph>
    </div>
  );
}
