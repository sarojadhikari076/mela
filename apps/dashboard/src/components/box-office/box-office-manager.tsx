'use client';

import { Pencil, Plus, ShoppingCart } from '@gravity-ui/icons';
import { Button, Paragraph } from '@heroui/react';
import type {
  AllocationList,
  AllocationView,
  BoxOfficeReport,
  EventStaffList,
} from '@mela/contracts';
import { Breakable, EmptyState, IconButton } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Panel } from '../../shared/panel';

import { AllocationDrawer } from './allocation-drawer';
import { TakingsPanel } from './takings-panel';

export type BoxOfficeManagerProps = {
  organizationId: string;
  eventId: string;
  /** Null for a role that can't set places aside. */
  allocations: AllocationList | null;
  candidates: EventStaffList['candidates'];
  tickets: { value: string; label: string }[];
  report: BoxOfficeReport;
  doorUrl: string;
};

type Editing = { allocation: AllocationView | null } | null;

/**
 * The box office (doc 07, decisions 456 to 458): tickets set aside for each seller, which they
 * sell in the door app, and what each has taken.
 */
export function BoxOfficeManager({
  organizationId,
  eventId,
  allocations,
  candidates,
  tickets,
  report,
  doorUrl,
}: BoxOfficeManagerProps) {
  const t = useTranslations('boxOffice');
  const router = useRouter();
  const [editing, setEditing] = useState<Editing>(null);

  return (
    <div className="flex flex-col gap-6">
      <Paragraph size="sm" className="text-muted">
        {t('doorAppHint', { url: doorUrl })}
      </Paragraph>
      {allocations && (
        <Panel
          action={
            <Button
              size="sm"
              variant="secondary"
              onPress={() => {
                setEditing({ allocation: null });
              }}
            >
              <Plus aria-hidden />
              {t('allocations.add')}
            </Button>
          }
          description={t('allocations.description')}
          title={t('allocations.title')}
        >
          {allocations.items.length === 0 ? (
            <EmptyState icon={ShoppingCart} size="sm" title={t('allocations.emptyTitle')}>
              {t('allocations.emptyHint')}
            </EmptyState>
          ) : (
            <ul className="flex flex-col divide-y divide-separator">
              {allocations.items.map((allocation) => (
                <li key={allocation.id} className="flex items-center justify-between gap-4 py-3">
                  <span className="min-w-0">
                    <span className="block font-medium">{allocation.sellerName}</span>
                    <Breakable
                      className="block text-sm text-muted"
                      value={allocation.sellerEmail}
                    />
                    <span className="block text-sm">{allocation.ticketName}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-3">
                    <span className="text-right text-sm tabular-nums">
                      {t('allocations.counts', {
                        sold: allocation.sold,
                        quantity: allocation.quantity,
                        left: allocation.left,
                      })}
                    </span>
                    <IconButton
                      icon={Pencil}
                      label={t('allocations.change', {
                        name: allocation.sellerName,
                        ticket: allocation.ticketName,
                      })}
                      size="sm"
                      variant="ghost"
                      onPress={() => {
                        setEditing({ allocation });
                      }}
                    />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}
      <TakingsPanel report={report} />
      {editing && (
        <AllocationDrawer
          allocation={editing.allocation}
          candidates={candidates}
          eventId={eventId}
          organizationId={organizationId}
          tickets={tickets}
          onClose={() => {
            setEditing(null);
          }}
          onSaved={() => {
            setEditing(null);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
