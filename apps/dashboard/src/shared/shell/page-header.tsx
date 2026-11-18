import { Heading, Paragraph } from '@heroui/react';
import type { ReactNode } from 'react';

export type PageHeaderProps = {
  title: string;
  description?: string;
  actions?: ReactNode;
  /** A `StatusChip` beside the title, never at the far right. */
  status?: ReactNode;
  /** 2 under an object's header, such as an event's tab, where the object's name is the `h1`. */
  level?: 1 | 2;
};

/**
 * Every page's title, with its actions on the right from `sm`, where the title block gives way
 * and its sentence wraps. On a phone the actions take the line under the title.
 */
export function PageHeader({ title, description, actions, status, level = 1 }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Heading
            level={level}
            className={
              level === 1
                ? 'font-display text-2xl font-semibold tracking-tight text-balance'
                : 'text-lg font-semibold'
            }
          >
            {title}
          </Heading>
          {status}
        </div>
        {description && <Paragraph className="text-muted">{description}</Paragraph>}
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">{actions}</div>
      )}
    </header>
  );
}
