'use client';

import { Pencil } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import type { CheckoutView } from '@mela/contracts';
import { Breakable } from '@mela/ui';
import { useTranslations } from 'next-intl';

export type BuyerRecapProps = { checkout: CheckoutView; onEdit: () => void };

export function BuyerRecap({ checkout, onEdit }: BuyerRecapProps) {
  const t = useTranslations('checkout');
  const { firstName, lastName, email, phone } = checkout;

  return (
    <div className="flex items-start justify-between gap-4 rounded-lg border border-border bg-surface p-4">
      <div className="flex min-w-0 flex-col text-sm">
        <span className="font-medium">
          {firstName} {lastName}
        </span>
        <Breakable className="text-muted" value={email} />
        <span className="text-muted">{phone}</span>
      </div>
      <Button size="sm" variant="tertiary" onPress={onEdit}>
        <Pencil aria-hidden />
        {t('change')}
      </Button>
    </div>
  );
}
