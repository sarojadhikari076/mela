import { Lock } from '@gravity-ui/icons';
import { EmptyState } from '@ticketpulse/ui';
import type { ComponentProps, ReactNode } from 'react';

import { PageFill } from './page-fill';
import { PageHeader } from './page-header';

export type EmptySectionProps = {
  title: string;
  description: string;
  emptyTitle: string;
  emptyHint: string;
  icon?: ComponentProps<typeof EmptyState>['icon'];
  action?: ReactNode;
};

/**
 * A section of the dashboard with nothing in it yet. It takes the whole page, like the list it
 * stands in for, so an empty section reads as a finished screen rather than a small box adrift in
 * a field of background.
 */
export function EmptySection({
  title,
  description,
  emptyTitle,
  emptyHint,
  icon,
  action,
}: EmptySectionProps) {
  return (
    <PageFill>
      <PageHeader title={title} description={description} />
      <EmptyState isFill action={action} icon={icon} size="lg" title={emptyTitle}>
        {emptyHint}
      </EmptyState>
    </PageFill>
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
