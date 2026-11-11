import { Lock } from '@gravity-ui/icons';
import { EmptyState } from '@mela/ui';
import { useTranslations } from 'next-intl';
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
  headingLevel?: 1 | 2;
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
  headingLevel,
}: EmptySectionProps) {
  return (
    <PageFill>
      <PageHeader description={description} level={headingLevel} title={title} />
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
  headingLevel?: 1 | 2;
};

/** A section this member's role can't open. The API refuses it whatever this page shows. */
export function ForbiddenSection({
  title,
  description,
  emptyTitle,
  headingLevel,
}: ForbiddenSectionProps) {
  const t = useTranslations('nav');

  return (
    <EmptySection
      description={description}
      emptyHint={t('askOwner')}
      emptyTitle={emptyTitle}
      headingLevel={headingLevel}
      icon={Lock}
      title={title}
    />
  );
}
