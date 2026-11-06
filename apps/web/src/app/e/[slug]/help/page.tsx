import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { ReportIssueForm } from '../../../../components/issues/report-issue-form';
import { getPublicEvent } from '../../../../lib/public-events';

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ order?: string | string[] }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const event = await getPublicEvent((await params).slug);

  return {
    title: event ? `Report a problem · ${event.name} · TicketPulse` : 'TicketPulse',
    robots: { index: false },
  };
}

export default async function ReportIssuePage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { order } = await searchParams;
  const event = await getPublicEvent(slug);

  if (!event) {
    notFound();
  }

  return (
    <main
      className="mx-auto w-full max-w-2xl flex-1 px-4 py-6 sm:py-10"
      data-brand={event.brandColor}
    >
      <ReportIssueForm
        eventName={event.name}
        // From the buyer's tickets page. The token that proves it stays in the fragment.
        orderCode={typeof order === 'string' ? order : undefined}
        organiserName={event.organiserName}
        slug={slug}
      />
    </main>
  );
}
