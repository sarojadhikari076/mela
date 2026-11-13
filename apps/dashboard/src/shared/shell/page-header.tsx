import { Heading, Paragraph } from '@heroui/react';
import type { ReactNode } from 'react';

export type PageHeaderProps = {
  title: string;
  description?: string;
  actions?: ReactNode;
  /** 2 under a layout that already carries the page's `h1`, such as an event's. */
  level?: 1 | 2;
};

/** Every page's title, with its one main action on the right. */
export function PageHeader({ title, description, actions, level = 1 }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="flex min-w-0 flex-col gap-1">
        <Heading level={level} className="font-display text-2xl font-semibold tracking-tight">
          {title}
        </Heading>
        {description && <Paragraph className="text-muted">{description}</Paragraph>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
