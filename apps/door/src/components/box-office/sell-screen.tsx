'use client';

import { ArrowLeft } from '@gravity-ui/icons';
import { Heading } from '@heroui/react';
import type { BoxOfficeSale } from '@mela/contracts';
import { IconButton } from '@mela/ui';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import type { SellableEvent } from '../../lib/use-box-office';

import { SaleDone } from './sale-done';
import { SaleForm } from './sale-form';
import { TakingsPanel } from './takings-panel';

export type SellScreenProps = {
  event: SellableEvent;
  userId: string;
  onBack: () => void;
  /** After a sale, so what is left to sell is read again. */
  onSold: () => void;
};

/** One event's box office: a sale, its tickets once it is made, and this seller's takings. */
export function SellScreen({ event, userId, onBack, onSold }: SellScreenProps) {
  const t = useTranslations('sell');
  const [done, setDone] = useState<BoxOfficeSale | null>(null);
  // A new form for each sale, so each has its own key (decision 456).
  const [sales, setSales] = useState(0);

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-5 p-4" id="main">
      <header className="flex items-center gap-2 pt-2">
        <IconButton icon={ArrowLeft} label={t('back')} variant="ghost" onPress={onBack} />
        <div className="flex min-w-0 flex-col">
          {/* eslint-disable-next-line no-restricted-syntax -- the scanner's bar title, sized to the bar beside its back button, not a page's (decision 1064). */}
          <Heading level={1} className="truncate text-lg font-semibold">
            {event.name}
          </Heading>
          <span className="text-xs text-muted">{t('heading')}</span>
        </div>
      </header>
      {done ? (
        <SaleDone
          sale={done}
          onNext={() => {
            setDone(null);
          }}
        />
      ) : (
        <SaleForm
          key={sales}
          event={event}
          onSold={(sale) => {
            setDone(sale);
            setSales((count) => count + 1);
            onSold();
          }}
        />
      )}
      <TakingsPanel
        eventId={event.id}
        organizationId={event.organizationId}
        refreshKey={String(sales)}
        userId={userId}
      />
    </main>
  );
}
