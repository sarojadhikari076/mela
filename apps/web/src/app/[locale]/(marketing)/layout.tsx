import type { ReactNode } from 'react';

import { WhatsAppButton } from '../../../components/marketing/whatsapp-button';
import { SiteChrome } from '../../../components/site-chrome';

export type MarketingLayoutProps = { children: ReactNode };

/** Organisers' and venues' pages, with a person to message one tap away when there's a number. */
export default function MarketingLayout({ children }: MarketingLayoutProps) {
  return (
    <SiteChrome>
      {children}
      <WhatsAppButton />
    </SiteChrome>
  );
}
