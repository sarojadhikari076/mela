import { cardVariants } from '@heroui/react';

/** A card on a function's page, as `/me`'s `Panel` draws one: a section with its own heading. */
export const FUNCTION_CARD = cardVariants().base({ className: 'min-w-0 gap-4 p-5' });

/** A list of rows on a surface, each row a link: a function, a contact, an invitation. */
export const ROW_LIST =
  'flex flex-col divide-y divide-separator overflow-hidden rounded-lg border border-border bg-surface';

/** One row of `ROW_LIST`, the whole of it pressable. */
export const ROW_LINK =
  'flex w-full items-center gap-3 p-4 text-start transition-colors hover:bg-surface-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus';
