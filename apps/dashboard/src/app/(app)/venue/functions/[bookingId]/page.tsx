import { ArrowLeft } from '@gravity-ui/icons';
import { includesLine, roleCan } from '@mela/contracts';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { FunctionSheetView } from '../../../../../components/bookings/function-sheet';
import { getFunctionSheet } from '../../../../../lib/server/function-sheets';
import { getActiveMembership } from '../../../../../lib/server/session';
import { PageHeader } from '../../../../../shared/shell/page-header';
import { TextLink } from '../../../../../shared/text-link';

type FunctionSheetPageProps = { params: Promise<{ bookingId: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('venue.sheet');

  return { title: `${t('title')} · Mela` };
}

/** One function's sheet (doc 22, P1h; decision 680), opened from its booking or the day. */
export default async function FunctionSheetPage({ params }: FunctionSheetPageProps) {
  const organization = await getActiveMembership();

  if (!organization || !includesLine(organization.offers, 'venue')) {
    notFound();
  }

  const { bookingId } = await params;
  const [t, sheet] = await Promise.all([
    getTranslations('venue.sheet'),
    getFunctionSheet(organization.id, bookingId),
  ]);

  if (!sheet) {
    notFound();
  }

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <TextLink
        className="inline-flex items-center gap-1 self-start text-sm md:hidden"
        href={`/venue/functions?date=${sheet.date}`}
      >
        <ArrowLeft aria-hidden />
        {t('dayTitle')}
      </TextLink>
      <PageHeader title={t('title')} />
      <FunctionSheetView
        canOpenBooking={roleCan(organization.role, 'read', 'Booking')}
        organizationId={organization.id}
        sheet={sheet}
      />
    </div>
  );
}
