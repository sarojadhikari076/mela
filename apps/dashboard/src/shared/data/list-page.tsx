import type { ComponentProps } from 'react';

import { PageFill } from '../shell/page-fill';

/** A page that's mostly a list. Its `DataGrid` takes the height left over and scrolls inside it. */
export function ListPage(props: ComponentProps<'div'>) {
  return <PageFill {...props} />;
}
