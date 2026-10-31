import { EmptyStateRoot, Heading, Paragraph } from '@heroui/react';

import { PageHeader } from './page-header';

type EmptySectionProps = {
  title: string;
  description: string;
  emptyTitle: string;
  emptyHint: string;
};

/** A section of the dashboard with nothing in it yet. */
export function EmptySection({ title, description, emptyTitle, emptyHint }: EmptySectionProps) {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={title} description={description} />
      <EmptyStateRoot className="flex flex-col items-center gap-1 rounded-3xl border border-separator px-6 py-16 text-center">
        <Heading level={2} className="text-lg">
          {emptyTitle}
        </Heading>
        <Paragraph size="sm" className="text-muted">
          {emptyHint}
        </Paragraph>
      </EmptyStateRoot>
    </div>
  );
}
