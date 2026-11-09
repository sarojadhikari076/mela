'use client';

import { ArrowUpFromLine, Ellipsis, Pencil, PersonPlus, PersonXmark } from '@gravity-ui/icons';
import {
  Button,
  Chip,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  Label,
  toast,
} from '@heroui/react';
import { attempt, guestsControllerExportGuests, guestsControllerRevoke } from '@mela/api-client';
import { fullName, GUEST_STATUSES, type GuestList, type GuestView } from '@mela/contracts';
import { formatCount } from '@mela/i18n';
import { Breakable, EmptyState } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { DataGrid, type DataColumn } from '../../shared/data/data-grid';
import { DownloadButton } from '../../shared/data/download-button';
import { ListPage } from '../../shared/data/list-page';
import { ListScope } from '../../shared/data/list-scope';
import { ListToolbar, ToolbarLabel } from '../../shared/data/list-toolbar';
import { OrderDrawer, useOpenOrder } from '../orders/order-drawer';

import { GuestDrawer, type GuestTicket } from './guest-drawer';
import { GuestImportDrawer } from './guest-import-drawer';

const STATUS_LABELS: Record<GuestView['status'], string> = {
  ACTIVE: 'On the list',
  REVOKED: 'Revoked',
};

const STATUS_FILTER = {
  param: 'status',
  label: 'Filter by status',
  allLabel: 'Everyone',
  options: GUEST_STATUSES.map((value) => ({ value, label: STATUS_LABELS[value] })),
};

export type GuestsManagerProps = {
  organizationId: string;
  eventId: string;
  page: GuestList;
  tickets: GuestTicket[];
  canEdit: boolean;
  canReadHealth: boolean;
  canRefund: boolean;
  /** Guests can still be added: the event hasn't ended, or been cancelled or archived. */
  isOpen: boolean;
  isFiltered: boolean;
};

/** The guest list for one event. Every guest is a real order, so a row opens the order drawer. */
export function GuestsManager({
  organizationId,
  eventId,
  page,
  tickets,
  canEdit,
  canReadHealth,
  canRefund,
  isOpen,
  isFiltered,
}: GuestsManagerProps) {
  const router = useRouter();
  const { orderId, open, close } = useOpenOrder();
  const [editing, setEditing] = useState<{ guest: GuestView | null } | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [revoking, setRevoking] = useState<GuestView | null>(null);
  const canAdd = canEdit && isOpen && tickets.length > 0;

  const saved = () => {
    setEditing(null);
    setIsImporting(false);
    router.refresh();
  };

  async function revoke(guest: GuestView): Promise<string | null> {
    const result = await attempt(() =>
      guestsControllerRevoke({
        client: browserApi,
        path: { orgId: organizationId, eventId, guestId: guest.id },
      }),
    );

    if (!result.ok) {
      return result.message;
    }

    toast.success(`${fullName(guest)} is off the list`);
    router.refresh();

    return null;
  }

  /**
   * The same two buttons in two places. In the toolbar their words are `ToolbarLabel`'s, so they
   * drop with every other toolbar word on a narrow row and leave the icons -- Download beside
   * them already did, and one labelled button next to an unlabelled one is the thing that looked
   * wrong. In the empty state the words stay: there is no row to save and nothing else to read.
   */
  const addButtons = (isToolbar: boolean) =>
    canAdd && (
      <>
        <Button
          variant="secondary"
          onPress={() => {
            setIsImporting(true);
          }}
        >
          <ArrowUpFromLine aria-hidden />
          {isToolbar ? <ToolbarLabel>Upload CSV</ToolbarLabel> : 'Upload CSV'}
        </Button>
        <Button
          variant="secondary"
          onPress={() => {
            setEditing({ guest: null });
          }}
        >
          <PersonPlus aria-hidden />
          {isToolbar ? <ToolbarLabel>Add guest</ToolbarLabel> : 'Add guest'}
        </Button>
      </>
    );

  const columns: DataColumn<GuestView>[] = [
    {
      id: 'name',
      header: 'Guest',
      isRowHeader: true,
      cell: (guest) => (
        <>
          <span className="font-medium">{fullName(guest)}</span>
          {guest.email && (
            <Breakable className="on-card-hidden block text-xs text-muted" value={guest.email} />
          )}
          {guest.note && (
            <span className="block text-xs whitespace-normal text-muted">{guest.note}</span>
          )}
        </>
      ),
    },
    {
      id: 'ticket',
      card: 'meta',
      header: 'Tickets',
      cell: ({ quantity, ticketName }) => (
        <span className="whitespace-normal">
          {quantity} × {ticketName}
        </span>
      ),
    },
    {
      id: 'checkedIn',
      card: 'meta',
      header: 'Arrived',
      from: 'roomy',
      cell: ({ checkedIn, quantity }) => (
        <span className="tabular-nums">
          {formatCount(checkedIn)}
          <span className="text-muted"> of {formatCount(quantity)}</span>
        </span>
      ),
    },
    {
      id: 'source',
      card: 'off',
      header: 'Added',
      from: 'wide',
      cell: ({ importName, isEmailed }) => (
        <span className="text-sm whitespace-normal">
          {importName ?? 'By hand'}
          {isEmailed && <span className="block text-xs text-muted">Emailed</span>}
        </span>
      ),
    },
    {
      id: 'status',
      card: 'state',
      header: 'Status',
      cell: ({ status }) => (
        <Chip color={status === 'ACTIVE' ? 'success' : 'default'} size="sm" variant="soft">
          {STATUS_LABELS[status]}
        </Chip>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      isHeaderHidden: true,
      align: 'end',
      cell: (guest) =>
        canEdit &&
        guest.status === 'ACTIVE' && (
          <DropdownRoot>
            <Button
              isIconOnly
              aria-label={`Actions for ${fullName(guest)}`}
              size="sm"
              variant="ghost"
            >
              <Ellipsis aria-hidden />
            </Button>
            <DropdownPopover>
              <DropdownMenu
                aria-label={`Actions for ${fullName(guest)}`}
                disabledKeys={guest.checkedIn > 0 ? ['revoke'] : []}
                onAction={(key) => {
                  if (key === 'edit') {
                    setEditing({ guest });
                  } else {
                    setRevoking(guest);
                  }
                }}
              >
                <DropdownItem id="edit" textValue="Edit">
                  <Pencil aria-hidden />
                  <Label>Edit</Label>
                </DropdownItem>
                <DropdownItem id="revoke" textValue="Take off the list" variant="danger">
                  <PersonXmark aria-hidden />
                  <Label>Take off the list</Label>
                </DropdownItem>
              </DropdownMenu>
            </DropdownPopover>
          </DropdownRoot>
        ),
    },
  ];

  return (
    <ListPage aria-label="Guest list">
      {page.total === 0 && !isFiltered ? (
        <EmptyState action={addButtons(false)} icon={PersonPlus} size="lg" title="No guests yet">
          {canAdd
            ? 'Add artists, crew, press and friends one by one, or upload a spreadsheet. Each gets a real ticket for the door.'
            : 'Guests added by your team appear here, each with a real ticket for the door.'}
        </EmptyState>
      ) : (
        <ListScope>
          <ListToolbar filters={[STATUS_FILTER]} searchLabel="Search guests">
            <span className="hidden text-sm text-muted tabular-nums lg:inline">
              {formatCount(page.activeTickets)} {page.activeTickets === 1 ? 'place' : 'places'}{' '}
              given
            </span>
            <DownloadButton
              fileName="guest-list"
              request={() =>
                guestsControllerExportGuests({
                  client: browserApi,
                  path: { orgId: organizationId, eventId },
                  parseAs: 'text',
                })
              }
            />
            {addButtons(true)}
          </ListToolbar>
          <DataGrid
            columns={columns}
            empty={
              <EmptyState isPlain icon={PersonPlus} size="sm" title="No guests match">
                Try another search or status.
              </EmptyState>
            }
            getRowId={({ id }) => id}
            label="Guests"
            page={page}
            onRowAction={({ id }) => {
              open(id);
            }}
          />
        </ListScope>
      )}

      {editing && (
        <GuestDrawer
          eventId={eventId}
          guest={editing.guest}
          organizationId={organizationId}
          tickets={tickets}
          onClose={() => {
            setEditing(null);
          }}
          onSaved={saved}
        />
      )}
      {isImporting && (
        <GuestImportDrawer
          eventId={eventId}
          organizationId={organizationId}
          tickets={tickets}
          onClose={() => {
            setIsImporting(false);
          }}
          onSaved={saved}
        />
      )}
      {revoking && (
        <ConfirmDialog
          body={
            revoking.quantity === 1
              ? `Their ticket stops working at the door, and the place goes back to ${revoking.ticketName}. Nobody is emailed.`
              : `Their ${String(revoking.quantity)} tickets stop working at the door, and the places go back to ${revoking.ticketName}. Nobody is emailed.`
          }
          confirm="Take off the list"
          title={`Take ${fullName(revoking)} off the guest list?`}
          onClose={() => {
            setRevoking(null);
          }}
          onConfirm={() => revoke(revoking)}
        />
      )}
      {orderId && (
        <OrderDrawer
          key={orderId}
          canReadHealth={canReadHealth}
          canRefund={canRefund}
          orderId={orderId}
          organizationId={organizationId}
          onClose={close}
        />
      )}
    </ListPage>
  );
}
