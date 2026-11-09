import { Card } from '@heroui/react';
import type { ReactNode } from 'react';

import { SectionHeader } from './section-header';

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
      <SectionHeader action={action} description={description} title={title} />
      {children}
    </Card>
  );
}
