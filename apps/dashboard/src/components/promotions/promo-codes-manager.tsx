'use client';

import {
  CirclePause,
  CirclePlay,
  Ellipsis,
  Pencil,
  Percent,
  Plus,
  Shapes3,
  TrashBin,
} from '@gravity-ui/icons';
import {
  Button,
  Chip,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  Label,
  Spinner,
  toast,
} from '@heroui/react';
import {
  attempt,
  promoCodesControllerExportCodes,
  promoCodesControllerRemove,
  promoCodesControllerSetBatchStatus,
} from '@mela/api-client';
import { PROMO_STATES } from '@mela/contracts';
import type { Page, PromoBatchList, PromoCodeView, TicketTypeView } from '@mela/contracts';
import { formatCount } from '@mela/i18n';
import { EmptyState } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import {
  describeDiscount,
  PROMO_STATE_COLORS,
  PROMO_STATE_LABELS,
} from '../../lib/labels/promo-labels';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { DataGrid, type DataColumn } from '../../shared/data/data-grid';
import { DownloadButton } from '../../shared/data/download-button';
import { ListPage } from '../../shared/data/list-page';
import { ListScope, useList } from '../../shared/data/list-scope';
import { ListToolbar, ToolbarLabel } from '../../shared/data/list-toolbar';

import { PromoCodeDrawer } from './promo-code-drawer';

const STATE_FILTER = {
  param: 'state',
  label: 'Filter by status',
  allLabel: 'All statuses',
  options: PROMO_STATES.map((value) => ({ value, label: PROMO_STATE_LABELS[value] })),
};

function appliesTo(code: PromoCodeView, tickets: TicketTypeView[]): string {
  const names = tickets.filter(({ id }) => code.ticketTypeIds.includes(id)).map(({ name }) => name);

  return names.length === 0 ? 'Every ticket' : names.join(', ');
}

export type ListActionsProps = {
  organizationId: string;
  eventId: string;
  canEdit: boolean;
};

/** Inside the list's scope, because what it acts on is whatever the filters show. */
function ListActions({ organizationId, eventId, canEdit }: ListActionsProps) {
  const router = useRouter();
  const { params } = useList();
  const [isBusy, setIsBusy] = useState(false);
  const batch = params.get('batch');
  const path = { orgId: organizationId, eventId };

  async function setActive(name: string, isActive: boolean) {
    setIsBusy(true);

    const result = await attempt(() =>
      promoCodesControllerSetBatchStatus({
        client: browserApi,
        path,
        body: { name, isActive },
      }),
    );

    if (result.ok) {
      toast.success(isActive ? `${name} resumed` : `${name} paused`);
      router.refresh();
    } else {
      toast.danger(result.message);
    }

    setIsBusy(false);
  }

  return (
    <>
      {canEdit && batch && (
        <DropdownRoot>
          <Button isDisabled={isBusy} variant="ghost">
            {isBusy ? <Spinner color="current" size="sm" /> : <Ellipsis aria-hidden />}
            <ToolbarLabel>This batch</ToolbarLabel>
          </Button>
          <DropdownPopover>
            <DropdownMenu
              aria-label="Actions for this batch"
              onAction={(key) => {
                void setActive(batch, key === 'resume');
              }}
            >
              <DropdownItem id="pause" textValue="Pause every code">
                <CirclePause aria-hidden />
                <Label>Pause every code</Label>
              </DropdownItem>
              <DropdownItem id="resume" textValue="Resume every code">
                <CirclePlay aria-hidden />
                <Label>Resume every code</Label>
              </DropdownItem>
            </DropdownMenu>
          </DropdownPopover>
        </DropdownRoot>
      )}
      <DownloadButton
        fileName={`promo-codes ${batch ?? 'all'}`}
        request={() =>
          promoCodesControllerExportCodes({
            client: browserApi,
            path,
            query: {
              q: params.get('q') ?? undefined,
              batch: batch ?? undefined,
              state: PROMO_STATES.find((state) => state === params.get('state')),
            },
            parseAs: 'text',
          })
        }
      />
    </>
  );
}

export type PromoCodesManagerProps = {
  organizationId: string;
  eventId: string;
  timezone: string;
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

  const columns: DataColumn<PromoCodeView>[] = [
    {
      id: 'code',
      header: 'Code',
      isRowHeader: true,
      cell: (code) => (
        <>
          <span className="font-medium">{code.code}</span>
          <span className="block text-xs text-muted">
            {describeDiscount(code)}
            {code.batchName && ` · ${code.batchName}`}
          </span>
        </>
      ),
    },
    {
      id: 'tickets',
      card: 'off',
      header: 'Applies to',
      from: 'wide',
      cell: (code) => <span className="whitespace-normal">{appliesTo(code, tickets)}</span>,
    },
    {
      id: 'used',
      card: 'meta',
      header: 'Used',
      cell: ({ used, maxUses }) => (
        <span className="tabular-nums">
          {formatCount(used)}
          {maxUses !== null && <span className="text-muted"> of {formatCount(maxUses)}</span>}
        </span>
      ),
    },
    {
      id: 'state',
      card: 'state',
      header: 'Status',
      cell: ({ state }) => (
        <Chip color={PROMO_STATE_COLORS[state]} size="sm" variant="soft">
          {PROMO_STATE_LABELS[state]}
        </Chip>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      isHeaderHidden: true,
      align: 'end',
      cell: (code) =>
        canEdit && (
          <DropdownRoot>
            <Button isIconOnly aria-label={`Actions for ${code.code}`} size="sm" variant="ghost">
              <Ellipsis aria-hidden />
            </Button>
            <DropdownPopover>
              <DropdownMenu
                aria-label={`Actions for ${code.code}`}
                disabledKeys={code.used > 0 ? ['delete'] : []}
                onAction={(key) => {
                  if (key === 'edit') {
                    setEditing({ promoCode: code });
                  } else {
                    setRemoving(code);
                  }
                }}
              >
                <DropdownItem id="edit" textValue="Edit">
                  <Pencil aria-hidden />
                  <Label>Edit</Label>
                </DropdownItem>
                <DropdownItem id="delete" textValue="Delete" variant="danger">
                  <TrashBin aria-hidden />
                  <Label>Delete</Label>
                </DropdownItem>
              </DropdownMenu>
            </DropdownPopover>
          </DropdownRoot>
        ),
    },
  ];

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
            // and does nothing is worse than one that does not. Editing was reachable only from
            // the row's own menu, which is a column on a wide table and a line at the foot of a
            // card. The menu keeps Delete, which should stay deliberate.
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
