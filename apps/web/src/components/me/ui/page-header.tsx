import { Paragraph } from '@heroui/react';
import { PageTitle } from '@mela/ui';
import type { ReactNode } from 'react';

export type PageHeaderProps = {
  title: string;
  description?: string;
  actions?: ReactNode;
  /** A `StatusChip` beside the title, never at the far right. */
  status?: ReactNode;
};

/**
 * A page of `/me`'s title, its actions at the end of the same row while they fit, and a sentence
 * under both (decision 894): the title gives way down to 10rem and wraps its own words before the
 * actions take the next line. The storefront's `PageTitle`, 24 then 30 from `sm`.
 */
export function PageHeader({ title, description, actions, status }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-1">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="flex min-h-10 min-w-0 flex-[1_1_10rem] flex-wrap items-center gap-x-3 gap-y-1">
          <PageTitle className="min-w-0" density="public">
            {title}
          </PageTitle>
          {status}
        </div>
        {Boolean(actions) && (
          <div className="flex min-h-10 max-w-full shrink-0 flex-wrap items-center gap-2">
            {actions}
          </div>
        )}
      </div>
      {description !== undefined && description !== '' && (
        <Paragraph className="max-w-prose text-muted">{description}</Paragraph>
      )}
    </header>
  );
}
