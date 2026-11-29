import { Card, Heading, Paragraph } from '@heroui/react';
import type { ReactNode } from 'react';

export type PanelProps = {
  title: string;
  description?: ReactNode;
  /** The section's one action, beside its title. */
  action?: ReactNode;
  className?: string;
  children: ReactNode;
};

/**
 * A titled card on a page of `/me`: the title and its action one row that wraps (decision 905),
 * a sentence under both, then the body. `min-w-0`, so a long line inside can't widen the page.
 */
export function Panel({ title, description, action, className = '', children }: PanelProps) {
  return (
    <Card className={`min-w-0 gap-4 p-5 ${className}`}>
      <div className="flex flex-col gap-0.5">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <Heading className="min-w-0 grow text-base font-semibold" level={2}>
            {title}
          </Heading>
          {Boolean(action) && (
            <div className="flex max-w-full shrink-0 flex-wrap items-center gap-2">{action}</div>
          )}
        </div>
        {Boolean(description) && (
          <Paragraph className="text-muted" size="sm">
            {description}
          </Paragraph>
        )}
      </div>
      {children}
    </Card>
  );
}
