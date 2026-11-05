import { Heading } from '@heroui/react';
import type { ReactNode } from 'react';

/** A titled group of fields inside a drawer's form, such as a ticket's price. */
export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-4">
      <Heading level={3} className="text-sm font-semibold">
        {title}
      </Heading>
      {children}
    </section>
  );
}
