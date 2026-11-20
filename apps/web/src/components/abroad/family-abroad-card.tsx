'use client';

import { Globe } from '@gravity-ui/icons';
import { buttonVariants, Heading, Paragraph } from '@heroui/react';
import type { FamilyBooking } from '@mela/contracts';
import { useTranslations } from 'next-intl';

import { Link } from '../../i18n/navigation';

export type FamilyAbroadCardProps = { booking: FamilyBooking };

/** The host's way to the page from abroad (P2e), which only the host sets up (decision 958). */
export function FamilyAbroadCard({ booking }: FamilyAbroadCardProps) {
  const t = useTranslations('abroad.card');

  if (booking.access.role !== 'HOST') {
    return null;
  }

  return (
    <section
      aria-labelledby="family-abroad"
      className="flex flex-col gap-3 rounded-2xl border border-separator p-4"
    >
      <div className="flex flex-col gap-1">
        <Heading className="text-lg font-semibold" id="family-abroad" level={2}>
          {t('title')}
        </Heading>
        <Paragraph className="text-muted" size="sm">
          {t('description')}
        </Paragraph>
      </div>
      <Link
        className={buttonVariants({ size: 'sm', variant: 'secondary', className: 'self-start' })}
        href={`/f/${booking.id}/abroad`}
      >
        <Globe aria-hidden />
        {t('open')}
      </Link>
    </section>
  );
}
