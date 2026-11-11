'use client';

import { Percent, Plus, Shapes3 } from '@gravity-ui/icons';
import { Button, toast } from '@heroui/react';
import { attempt, promoCodesControllerRemove } from '@mela/api-client';
import { PROMO_STATES } from '@mela/contracts';
import type {
  Page,
  PromoBatchList,
  PromoCodeView,
  TicketTypeView,
  CurrencyCode,
} from '@mela/contracts';
import { formatCount } from '@mela/i18n';
import { EmptyState } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { PROMO_STATE_LABELS } from '../../lib/labels/promo-labels';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { DataGrid } from '../../shared/data/data-grid';
import { ListPage } from '../../shared/data/list-page';
import { ListScope } from '../../shared/data/list-scope';
import { ListToolbar, ToolbarLabel } from '../../shared/data/list-toolbar';

import { promoCodeColumns } from './promo-code-columns';
import { PromoCodeDrawer } from './promo-code-drawer';
import { ListActions } from './promo-list-actions';

const STATE_FILTER = {
  param: 'state',
  label: 'Filter by status',
  allLabel: 'All statuses',
  options: PROMO_STATES.map((value) => ({ value, label: PROMO_STATE_LABELS[value] })),
};

export type PromoCodesManagerProps = {
  organizationId: string;
  eventId: string;
  timezone: string;
  currency: CurrencyCode;
  page: Page<PromoCodeView>;
  batches: PromoBatchList['items'];
  tickets: TicketTypeView[];
  canEdit: boolean;
  isFiltered: boolean;
};

export function PromoCodesManager({
  organizationId,
  eventId,
  timezone,
  currency,
  page,
  batches,
  tickets,
  canEdit,
  isFiltered,
}: PromoCodesManagerProps) {
  const router = useRouter();
  const [editing, setEditing] = useState<{ promoCode?: PromoCodeView; isBatch?: boolean } | null>(
    null,
  );
  const [removing, setRemoving] = useState<PromoCodeView | null>(null);

  async function remove({ id, code }: PromoCodeView): Promise<string | null> {
    const result = await attempt(() =>
      promoCodesControllerRemove({
        client: browserApi,
        path: { orgId: organizationId, eventId, promoCodeId: id },
      }),
    );

    if (!result.ok) {
      return result.message;
    }

    toast.success(`${code} deleted`);
    router.refresh();

    return null;
  }

  const addCode = canEdit && (
    <>
      <Button
        variant="secondary"
        onPress={() => {
          setEditing({ isBatch: true });
        }}
      >
        <Shapes3 aria-hidden />
        <ToolbarLabel>Generate codes</ToolbarLabel>
      </Button>
      <Button
        variant="secondary"
        onPress={() => {
          setEditing({});
        }}
      >
        <Plus aria-hidden />
        <ToolbarLabel>Add promo code</ToolbarLabel>
      </Button>
    </>
  );

  const batchFilter = {
    param: 'batch',
    label: 'Filter by batch',
    allLabel: 'All batches',
    options: batches.map(({ name, codes }) => ({
      value: name,
      label: `${name} (${formatCount(codes)})`,
    })),
  };

  const columns = promoCodeColumns({
    tickets,
    canEdit,
    onEdit: (code) => {
      setEditing({ promoCode: code });
    },
    onRemove: (code) => {
      setRemoving(code);
    },
  });

  return (
    <ListPage aria-label="Promo codes">
      {page.total === 0 && !isFiltered ? (
        <EmptyState action={addCode} icon={Percent} size="lg" title="No promo codes yet">
          Reward early supporters, or thank a partner with a discount.
        </EmptyState>
      ) : (
        <ListScope>
          <ListToolbar
            filters={batches.length > 0 ? [STATE_FILTER, batchFilter] : [STATE_FILTER]}
            searchLabel="Search codes"
          >
            <ListActions canEdit={canEdit} eventId={eventId} organizationId={organizationId} />
            {addCode}
          </ListToolbar>
          <DataGrid
            columns={columns}
            empty={
              <EmptyState isPlain icon={Percent} size="sm" title="No codes match">
                Try another search or status.
              </EmptyState>
            }
            getRowId={({ id }) => id}
            label="Promo codes"
            page={page}
            // Every other list in the dashboard opens its row, and a card that looks pressable
            // and does nothing is worse than one that does not. The row's own menu is a column on
            // a wide table and a line at the foot of a card, so editing is not left to it. The
            // menu keeps Delete, which should stay deliberate.
            {...(canEdit && {
              onRowAction: (code: PromoCodeView) => {
                setEditing({ promoCode: code });
              },
            })}
          />
        </ListScope>
      )}

      {editing && (
        <PromoCodeDrawer
          currency={currency}
          isBatch={editing.isBatch ?? false}
          eventId={eventId}
          organizationId={organizationId}
          timezone={timezone}
          tickets={tickets}
          {...(editing.promoCode && { promoCode: editing.promoCode })}
          onClose={() => {
            setEditing(null);
          }}
        />
      )}
      {removing && (
        <ConfirmDialog
          body="Nobody has used this code, so nothing else changes."
          confirm="Delete code"
          title={`Delete ${removing.code}?`}
          onClose={() => {
            setRemoving(null);
          }}
          onConfirm={() => remove(removing)}
        />
      )}
    </ListPage>
  );
}
