import { Card } from '@heroui/react';
import type { ReactNode, Ref } from 'react';

import { SectionHeader } from './section-header';

export type PanelProps = {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  /** For `useFocusOnChange`, when the panel's body is replaced in place. */
  headingRef?: Ref<HTMLHeadingElement>;
  className?: string;
  children: ReactNode;
};

/**
 * A titled block of a page. Keeps one padding and one heading size across the dashboard.
 *
 * `min-w-0`, because a panel is usually a grid or flex item: without it a truncated line inside
 * holds the panel at that line's full width, and the page scrolls sideways.
 */
export function Panel({
  title,
  description,
  action,
  headingRef,
  className = '',
  children,
}: PanelProps) {
  return (
    <Card className={`min-w-0 gap-4 p-5 ${className}`}>
      <SectionHeader
        action={action}
        description={description}
        headingRef={headingRef}
        title={title}
      />
      {children}
    </Card>
  );
}
