import { Heading, Paragraph } from '@heroui/react';
import type { ReactNode } from 'react';

export type PageHeaderProps = {
  title: string;
  description?: string;
  actions?: ReactNode;
  /** 2 where something else on the page is its `h1`, as the storefront's in an event's preview. */
  level?: 1 | 2;
};

/**
 * Every page's title, with its actions on the right.
 *
 * From `sm` the actions keep the right edge whatever the description's length: the title block
 * gives way and its sentence wraps. Wrapping the row instead dropped three buttons under a long
 * description on a screen with room for both. On a phone they take the line under the title.
 */
export function PageHeader({ title, description, actions, level = 1 }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Heading level={level} className="font-display text-2xl font-semibold tracking-tight">
          {title}
        </Heading>
        {description && <Paragraph className="text-muted">{description}</Paragraph>}
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">{actions}</div>
      )}
    </header>
  );
}
