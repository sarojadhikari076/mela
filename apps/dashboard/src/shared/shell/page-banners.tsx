import type { Announcement, Membership } from '@mela/contracts';

import { AnnouncementBanners } from './announcement-banners';
import { SuspensionBanner } from './suspension-banner';
import { TwoStepBanner } from './two-step-banner';
import { ViewingBanner } from './viewing-banner';

export type PageBannersProps = {
  active: Membership;
  /** Set while Mela staff view this organisation (decision 499). */
  viewing: { expiresAt: string } | null;
  notices: Announcement[];
  /** This person's role here needs an authenticator app they haven't set up (decision 596). */
  needsTwoStep: boolean;
};

/**
 * What sits across the top of every page: that staff are viewing, Mela's notices, a second step
 * still to set up, and a suspension, most pressing last so it sits nearest the page.
 */
export function PageBanners({ active, viewing, notices, needsTwoStep }: PageBannersProps) {
  return (
    <>
      {viewing && (
        <ViewingBanner
          expiresAt={viewing.expiresAt}
          name={active.name}
          organizationId={active.id}
        />
      )}
      <AnnouncementBanners items={notices} />
      {needsTwoStep && !viewing && <TwoStepBanner />}
      {active.suspension && (
        <SuspensionBanner name={active.name} reason={active.suspension.reason} />
      )}
    </>
  );
}
