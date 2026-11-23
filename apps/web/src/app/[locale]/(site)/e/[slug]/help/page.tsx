import { emergencyNumberIn } from '@mela/contracts';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { ReportIssueForm } from '../../../../../../components/issues/report-issue-form';
import { PageShell } from '../../../../../../components/page-shell';
import { getPublicEvent } from '../../../../../../lib/public-events';

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ order?: string | string[] }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [event, t] = await Promise.all([
    getPublicEvent((await params).slug),
    getTranslations('issues.report'),
  ]);

  return {
    title: event ? t('metaTitleEvent', { event: event.name }) : t('metaTitle'),
    robots: { index: false },
  };
}

/**
 * Cache Components checks that a route's App Shell -- the part every link to it shares -- holds
 * nothing that belongs to one URL, and `next dev` reports a page like this as "URL data outside of
 * Suspense": `params` and `searchParams` are both read in the body.
 *
 * Next offers two fixes, stream or block, and this page is the blocking case. A shell can only
 * hold what is true of every event, and on this page that is the `<h1>` alone --
 * the eyebrow, the sentence naming the organiser, the brand colour and the form's own event all
 * come from the slug. Streaming would show a skeleton of the form for as long as one cached read
 * takes and then replace it, which is a worse thing to look at than the form arriving. The event
 * page next door blocks for the same reason and says so.
 */
export const instant = false;

export default async function ReportIssuePage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { order } = await searchParams;
  const event = await getPublicEvent(slug);

  if (!event) {
    notFound();
  }

  return (
    <PageShell data-brand={event.brandColor} width="reading">
      <ReportIssueForm
        emergencyNumber={emergencyNumberIn(event.timezone)}
        eventName={event.name}
        // From the buyer's tickets page. The token that proves it stays in the fragment.
        orderCode={typeof order === 'string' ? order : undefined}
        organiserName={event.organiserName}
        slug={slug}
      />
    </PageShell>
  );
}
