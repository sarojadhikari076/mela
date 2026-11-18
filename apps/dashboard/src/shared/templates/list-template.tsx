import type { ComponentProps } from 'react';

import { PageFill } from '../shell/page-fill';
import { PageHeader, type PageHeaderProps } from '../shell/page-header';

export type ListTemplateProps = ComponentProps<'div'> & Partial<PageHeaderProps>;

/**
 * The list page (decision 745): the title, one toolbar row, then the list, which takes the height
 * left and scrolls inside itself. Left without a `title` where the page draws its own header.
 */
export function ListTemplate({
  title,
  description,
  actions,
  level,
  children,
  ...props
}: ListTemplateProps) {
  return (
    <PageFill {...props}>
      {title !== undefined && (
        <PageHeader actions={actions} description={description} level={level} title={title} />
      )}
      {children}
    </PageFill>
  );
}
