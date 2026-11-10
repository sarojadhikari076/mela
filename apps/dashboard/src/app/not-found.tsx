import { StatusScreen } from '@mela/ui';
import type { Metadata } from 'next';

import { ButtonLink } from '../shared/button-link';

export const metadata: Metadata = { title: 'Page not found · Mela' };

export default function NotFound() {
  return (
    <StatusScreen
      id="main"
      actions={<ButtonLink href="/">Back to the dashboard</ButtonLink>}
      code="404"
      title="We can't find that page"
    >
      The link may be old, or the page may have moved.
    </StatusScreen>
  );
}
