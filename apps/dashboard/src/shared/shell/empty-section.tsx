import { Lock } from '@gravity-ui/icons';
import { EmptyState } from '@ticketpulse/ui';
import type { ComponentProps, ReactNode } from 'react';

import { PageHeader } from './page-header';

export type EmptySectionProps = {
  title: string;
  description: string;
  emptyTitle: string;
  emptyHint: string;
  icon?: ComponentProps<typeof EmptyState>['icon'];
  action?: ReactNode;
};

/** A section of the dashboard with nothing in it yet. */
export function EmptySection({
  title,
  description,
  emptyTitle,
  emptyHint,
  icon,
  action,
}: EmptySectionProps) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={title} description={description} />
      <EmptyState action={action} icon={icon} size="lg" title={emptyTitle}>
        {emptyHint}
      </EmptyState>
    </div>
  );
}

export type ForbiddenSectionProps = {
  title: string;
  description: string;
  emptyTitle: string;
};

/** A section this member's role can't open. The API refuses it whatever this page shows. */
export function ForbiddenSection({ title, description, emptyTitle }: ForbiddenSectionProps) {
  return (
    <EmptySection
      description={description}
      emptyHint="Ask your organisation's owner if you need access."
      emptyTitle={emptyTitle}
      icon={Lock}
      title={title}
    />
  );
}
