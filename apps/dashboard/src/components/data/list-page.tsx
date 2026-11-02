import type { ComponentProps } from 'react';

/** A page that's mostly a list. Its `DataGrid` takes the height left over and scrolls inside it. */
export function ListPage(props: ComponentProps<'div'>) {
  return <div data-page-fill className="flex h-full min-h-0 flex-col gap-4" {...props} />;
}
