import { includesLine, roleCan } from '@mela/contracts';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { OrganizerCheckPanel } from '../../../../components/payouts/organizer-check-panel';
import { PayoutsCard } from '../../../../components/settings/payouts-card';
import { getOrganizerCheck } from '../../../../lib/server/ledger';
import { getActiveMembership, getOrganizationPayouts } from '../../../../lib/server/session';
import { ForbiddenSection } from '../../../../shared/shell/empty-section';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings.pages');

  return { title: `${t('payments')} · Mela` };
}

export type PaymentsPageProps = {
  searchParams: Promise<{ stripe?: string }>;
};

/** How ticket money reaches the organiser: Stripe, or Mela's identity check for rupees. */
export default async function PaymentsPage({ searchParams }: PaymentsPageProps) {
  const [{ stripe }, t, organization] = await Promise.all([
    searchParams,
    getTranslations('settings'),
    getActiveMembership(),
  ]);

  // A venue is paid by its own families, into its own account (decision 663): no payouts to show.
  if (
    !organization ||
    !roleCan(organization.role, 'read', 'PayoutAccount') ||
    !includesLine(organization.offers, 'tickets')
  ) {
    return <ForbiddenSection emptyTitle={t('forbidden')} level={2} title={t('pages.payments')} />;
  }

  // Mela collects rupees itself and pays organisers out (decision 427), so it checks who they are
  // first (decision 464). Elsewhere Stripe does that, and the card below is all there is.
  const collectsRupees = organization.currency === 'NPR';
  const [payouts, check] = await Promise.all([
    getOrganizationPayouts(organization.id),
    collectsRupees ? getOrganizerCheck(organization.id) : null,
  ]);
  const canEdit = roleCan(organization.role, 'write', 'PayoutAccount');

  if (!payouts) {
    return <ForbiddenSection emptyTitle={t('forbidden')} level={2} title={t('pages.payments')} />;
  }

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      {check && (
        <OrganizerCheckPanel canEdit={canEdit} check={check} organizationId={organization.id} />
      )}
      {/* Stripe's card, where Stripe pays out. A rupee organiser has the check instead. */}
      {(payouts.isOffered || !check) && (
        <PayoutsCard
          canEdit={canEdit}
          currency={organization.currency}
          hasExpired={stripe === 'expired'}
          hasReturned={stripe === 'returned'}
          organizationId={organization.id}
          payouts={payouts}
        />
      )}
    </div>
  );
}
