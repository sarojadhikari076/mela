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

import { AllocationDrawer, type AllocationTicket } from './allocation-drawer';
import { TakingsPanel } from './takings-panel';

export type BoxOfficeManagerProps = {
  organizationId: string;
  eventId: string;
  /** Null for a role that can't set places aside. */
  allocations: AllocationList | null;
  candidates: EventStaffList['candidates'];
  tickets: AllocationTicket[];
  report: BoxOfficeReport;
  doorUrl: string;
};

type Editing = { seller: { userId: string; name: string } | null } | null;

/** One row per seller, with each ticket they were given, in the order they were first given one. */
function bySeller(allocations: readonly AllocationView[]) {
  const sellers = new Map<string, AllocationView[]>();

  for (const allocation of allocations) {
    sellers.set(allocation.userId, [...(sellers.get(allocation.userId) ?? []), allocation]);
  }

  return [...sellers.values()].flatMap((items) => {
    const [first] = items;

    return first ? [{ ...first, items }] : [];
  });
}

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
                setEditing({ seller: null });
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
              {bySeller(allocations.items).map(({ userId, sellerName, sellerEmail, items }) => (
                <li key={userId} className="flex items-start justify-between gap-4 py-3">
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="min-w-0">
                      <span className="block font-medium">{sellerName}</span>
                      <Breakable className="block text-sm text-muted" value={sellerEmail} />
                    </span>
                    <ul className="flex flex-col gap-0.5">
                      {items.map(({ id, ticketName, quantity, sold, left }) => (
                        <li key={id} className="flex justify-between gap-4 text-sm">
                          <span className="min-w-0 truncate">{ticketName}</span>
                          <span className="shrink-0 text-right tabular-nums">
                            {t('allocations.counts', { sold, quantity, left })}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </span>
                  <IconButton
                    icon={Pencil}
                    label={t('allocations.change', { name: sellerName })}
                    size="sm"
                    variant="ghost"
                    onPress={() => {
                      setEditing({ seller: { userId, name: sellerName } });
                    }}
                  />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}
      <TakingsPanel report={report} />
      {editing && (
        <AllocationDrawer
          allocations={allocations?.items ?? []}
          candidates={candidates}
          seller={editing.seller}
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
