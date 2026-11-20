'use client';

import { BookOpen, Pencil } from '@gravity-ui/icons';
import { buttonVariants, Heading, Paragraph } from '@heroui/react';
import type { FamilyBooking } from '@mela/contracts';
import { useTranslations } from 'next-intl';

import { Link } from '../../i18n/navigation';

export type FamilyGiftsCardProps = { booking: FamilyBooking };

/**
 * The family page's way to the sagun (P2d): the gift table for whoever the host trusts with it,
 * and the ledger for the host and anyone with `GIFTS` (decision 951). Nothing for anyone else.
 */
export function FamilyGiftsCard({ booking }: FamilyGiftsCardProps) {
  const t = useTranslations('gifts.card');
  const { permissions } = booking.access;
  const readsLedger = permissions.includes('GIFTS');
  const writes = readsLedger || permissions.includes('GIFT_TABLE');
  const isOpen = booking.status === 'CONFIRMED' || booking.status === 'COMPLETED';

  if (!writes) {
    return null;
  }

  return (
    <section
      aria-labelledby="family-gifts"
      className="flex flex-col gap-3 rounded-2xl border border-separator p-4"
    >
      <div className="flex flex-col gap-1">
        <Heading className="text-lg font-semibold" id="family-gifts" level={2}>
          {t('title')}
        </Heading>
        <Paragraph className="text-muted" size="sm">
          {t('description')}
        </Paragraph>
      </div>
      <div className="flex flex-wrap gap-2">
        {isOpen && (
          <Link className={buttonVariants({ size: 'sm' })} href={`/f/${booking.id}/table`}>
            <Pencil aria-hidden />
            {t('table')}
          </Link>
        )}
        {readsLedger && (
          <Link
            className={buttonVariants({ size: 'sm', variant: 'secondary' })}
            href={`/f/${booking.id}/gifts`}
          >
            <BookOpen aria-hidden />
            {t('ledger')}
          </Link>
        )}
      </div>
      {!isOpen && (
        <Paragraph className="text-muted" size="sm">
          {t('closed')}
        </Paragraph>
      )}
    </section>
  );
}
