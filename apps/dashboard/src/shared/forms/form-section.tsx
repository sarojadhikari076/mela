import { Heading } from '@heroui/react';
import type { ReactNode } from 'react';

export type FormSectionProps = { title: string; children: ReactNode };

/** A titled group of fields inside a drawer's form, such as a ticket's price. */
export function FormSection({ title, children }: FormSectionProps) {
  return (
    <section aria-label={title} className="flex flex-col gap-4">
      <Heading level={3} className="text-sm font-semibold">
        {title}
      </Heading>
      {children}
    </section>
  );
}
