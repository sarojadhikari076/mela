import type { ReactNode } from 'react';

import { MainArea } from '../../../components/site-chrome';

export type FocusLayoutProps = { children: ReactNode };

/**
 * The money path: checkout, a family's quote and its receipts (decision 782). Each page draws its
 * own `FocusHeader` and `FocusFooter`, since only the page knows its event, timer and seller.
 */
export default function FocusLayout({ children }: FocusLayoutProps) {
  return <MainArea>{children}</MainArea>;
}
