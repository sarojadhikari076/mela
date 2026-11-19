import { Calendar } from '@gravity-ui/icons';
import { roleCan, type Membership } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';

import { getForwardBook } from '../../lib/server/forward-book';
import { ButtonLink } from '../../shared/button-link';
import { PageHeader } from '../../shared/shell/page-header';

import { ForwardBookView } from './forward-book';
import { LogEnquiryButton } from './log-enquiry-button';

export type VenueHomeProps = {
  organization: Membership;
  /** The setup card, which onboarding owns (decision 765). */
  getStarted: ReactNode;
  /** Who is signed in, for a new venue's welcome. */
  firstName: string;
};

/**
 * A venue-only organisation's home (decision 824): a sentence of the week's facts as the title,
 * "2 functions this week · Rs 16,35,000 due", Log enquiry and Hold a date beside it, then the
 * forward book. A venue with no halls yet is welcomed instead, with setting up first; after that
 * the setup card waits at the foot of the page until it is done.
 */
export async function VenueHome({ organization, firstName, getStarted }: VenueHomeProps) {
  const [t, home, book] = await Promise.all([
    getTranslations('venue.home'),
    getTranslations('home'),
    getForwardBook(organization.id),
  ]);
  const canWrite = roleCan(organization.role, 'write', 'Booking');
  const isNew = !book || book.halls.length === 0;
  const title =
    book && !isNew
      ? t('headline', { count: book.functions.length, due: formatMoney(book.money.dueThisWeek) })
      : home('welcome', { name: firstName });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        description={isNew ? home('venueLead', { organisation: organization.name }) : undefined}
        actions={
          canWrite &&
          !isNew && (
            <>
              <LogEnquiryButton organizationId={organization.id} />
              <ButtonLink href="/venue/calendar" variant="secondary">
                <Calendar aria-hidden />
                {t('holdDate')}
              </ButtonLink>
            </>
          )
        }
        title={title}
      />
      {isNew && getStarted}
      {book && <ForwardBookView book={book} />}
      {!isNew && getStarted}
    </div>
  );
}
