'use client';

import type { Briefcase } from '@gravity-ui/icons';
import { EmptyState } from '@mela/ui';

/** Times are formatted on the server, because Node and browsers name time zones differently. */
export type Dated<Row> = Row & { when: string };

export const LINK = 'font-medium hover:underline';

export type EmptyProps = { icon: typeof Briefcase; title: string };

export function Empty({ icon, title }: EmptyProps) {
  return (
    <EmptyState isPlain icon={icon} size="sm" title={title}>
      Try another search, or clear the filters.
    </EmptyState>
  );
}
