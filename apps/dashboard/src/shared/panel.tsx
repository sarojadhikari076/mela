import { Card, Heading, Paragraph } from '@heroui/react';
import type { ReactNode } from 'react';

export type PanelProps = {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
};

/** A titled block of a page. Keeps one padding and one heading size across the dashboard. */
export function Panel({ title, description, action, className = '', children }: PanelProps) {
  return (
    <Card className={`gap-4 p-5 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <Heading level={2} className="text-base font-semibold">
            {title}
          </Heading>
          {description && (
            <Paragraph size="sm" className="text-muted">
              {description}
            </Paragraph>
          )}
        </div>
        {action}
      </div>
      {children}
    </Card>
  );
}
