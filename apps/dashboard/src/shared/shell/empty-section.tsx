import { Lock } from '@gravity-ui/icons';
import { EmptyState } from '@mela/ui';
import { useTranslations } from 'next-intl';
import type { ComponentProps, ReactNode } from 'react';

import { PageFill } from './page-fill';
import { PageHeader } from './page-header';

export type EmptySectionProps = {
  /** Left out where `header` stands in for the page title. */
  title?: string;
  description?: string;
  emptyTitle: string;
  emptyHint: string;
  icon?: ComponentProps<typeof EmptyState>['icon'];
  action?: ReactNode;
  level?: 1 | 2;
  /** In the page title's place, where a section has a header of its own, such as Finance's tabs. */
  header?: ReactNode;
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
  level = 1,
  header,
}: EmptySectionProps) {
  return (
    <PageFill>
      {header ?? <PageHeader description={description} level={level} title={title ?? ''} />}
      <EmptyState isFill action={action} icon={icon} size="lg" title={emptyTitle}>
        {emptyHint}
      </EmptyState>
    </PageFill>
  );
}

export type ForbiddenSectionProps = {
  title?: string;
  description?: string;
  emptyTitle: string;
  level?: 1 | 2;
  header?: ReactNode;
};

/** A section this member's role can't open. The API refuses it whatever this page shows. */
export function ForbiddenSection({
  title,
  description,
  emptyTitle,
  level = 1,
  header,
}: ForbiddenSectionProps) {
  const t = useTranslations('nav');

  return (
    <EmptySection
      description={description}
      emptyHint={t('askOwner')}
      emptyTitle={emptyTitle}
      header={header}
      icon={Lock}
      level={level}
      title={title}
    />
  );
}
