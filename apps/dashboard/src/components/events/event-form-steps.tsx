'use client';

import { Card, Paragraph } from '@heroui/react';
import type { ReactNode } from 'react';

export type TabCardProps = { title: string; children: ReactNode; footer?: ReactNode };

/**
 * One tab's fields, on a card, at a width that's comfortable to read.
 *
 * Saving belongs **on the card**, under a rule at its foot, rather than loose on the page below
 * it: the button acts on these fields, and a control that sits outside the thing it changes reads
 * as belonging to the page. The rule is full-bleed, so it meets both edges of the card instead of
 * stopping short inside the padding.
 *
 * **The card is the width of its fields.** A full-width card with the fields capped inside it
 * puts its right edge far past the last field and leaves Save changes in empty space. A card is
 * the box around a thing, so it is the size of the thing; then a footer button lines up with the
 * fields wherever it sits, and it lines up with the fields wherever it sits.
 */
export function TabCard({ title, children, footer }: TabCardProps) {
  return (
    <Card className="max-w-3xl gap-5 p-5">
      <Paragraph size="sm" className="text-muted">
        {title}
      </Paragraph>
      <div className="flex flex-col gap-4">{children}</div>
      {Boolean(footer) && (
        <div className="-mx-5 -mb-5 flex flex-col gap-4 border-t border-separator px-5 py-4">
          {footer}
        </div>
      )}
    </Card>
  );
}
